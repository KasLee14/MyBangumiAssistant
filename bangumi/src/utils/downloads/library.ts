/**
 * 本地资源库
 *
 * 职责：扫描下载根目录，按任务与目录归组，校验媒体读取和删除。
 * 边界：仅接受本次扫描的文件标识，跳过链接与未完成任务。
 */
import { lstat, readdir, realpath, unlink } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';

import type {
  DownloadRecord,
  LibraryDeleteResult,
  LibrarySeries,
  LibraryVideo,
  LibraryView
} from '@bgm/contract';

import { AppError } from '../error/index.js';
import { normalizeWindowsRoot } from '../qbittorrent/downloads.js';
import { isInsideRoot, readDownloadSettings } from '../qbittorrent/index.js';
import { parseEpisode } from './matcher.js';
import { readRecords } from './records.js';
import { revealFolder } from './reveal.js';
import { VIDEO_TYPES, videoId } from './videos.js';

interface Entry {
  root: string;
  path: string;
  mime: string;
  group: string;
  video: LibraryVideo;
}

interface Group extends LibrarySeries {
  videos: (LibraryVideo & { order: number })[];
}

const collator = new Intl.Collator('zh-CN', { numeric: true });
const unavailable = (): AppError =>
  new AppError('INVALID_INPUT', '文件或下载目录已变化，请重新扫描。');

/** Windows 下忽略路径大小写 */
function pathKey(path: string): string {
  return process.platform === 'win32' ? path.toLowerCase() : path;
}

/** 按任务路径建索引，遍历大目录时只查文件和祖先 */
function indexRecords(records: DownloadRecord[]) {
  const tasks = new Map<string, DownloadRecord>();
  const unknown = new Map<string, DownloadRecord>();
  const folders = new Map<string, DownloadRecord | null>();
  for (const row of records) {
    if (!isAbsolute(row.savePath) || row.failureStage === 'add') continue;
    const dir = pathKey(resolve(row.savePath));
    const name = row.torrentName;
    if (!name || /[\\/:]/u.test(name) || /[. ]$/u.test(name)) {
      if (row.status !== 'completed') unknown.set(dir, row);
      continue;
    }
    const target = pathKey(join(dir, name));
    if (!tasks.has(target) || row.status !== 'completed') tasks.set(target, row);
    const prev = folders.get(dir);
    folders.set(dir, prev === undefined || prev?.bgmId === row.bgmId ? row : null);
  }
  const match = (path: string): DownloadRecord | undefined => {
    let owner: DownloadRecord | undefined;
    let pending: DownloadRecord | undefined;
    let key = pathKey(path);
    for (;;) {
      const row = tasks.get(key);
      if (row && row.status !== 'completed') return row;
      owner ??= row;
      pending ??= unknown.get(key);
      const parent = dirname(key);
      if (parent === key) return owner ?? pending;
      key = parent;
    }
  };
  return { match, folders };
}

/** 根目录散集按去掉集号的片名聚合，纯数字文件保留在同一组 */
function looseTitle(stem: string): string {
  const title = stem
    .replace(/^(?:\[[^\]]+\]\s*)+(?=[^\s[])/u, '')
    .split(
      /(?:[ ._-]*S\d{1,2}E\d|第\s*\d+\s*[话話集回]|[ ._-]+(?:EP?|[-–—])?\s*\d{1,3}(?!\d|p)|[[【]\d{1,3}[\]】])/iu
    )[0]
    ?.trim();
  return !title || /^(?:EP?)?\d+$/iu.test(title) ? '根目录散集' : title;
}

/** 识别集号与季号，无法确认时保留文件名 */
function episodeOf(stem: string, row?: DownloadRecord): { label: string; order: number } {
  const season = /S(\d{1,2})E(\d{1,4})/iu.exec(stem);
  const bare = /(?:^|[\s._-])(\d{1,3})(?:v\d+)?$/iu.exec(stem)?.[1];
  const number = row?.episodeNumber ?? parseEpisode(null, stem) ?? (bare ? Number(bare) : null);
  if (number === null) return { label: stem, order: Infinity };
  const prefix = season ? '第 ' + Number(season[1]) + ' 季 · ' : '';
  return {
    label: prefix + '第 ' + number + ' 集',
    order: Number(season?.[1] ?? 0) * 10000 + number
  };
}

/** 使用路径、文件身份与修改时间拒绝过期的操作 */
async function identify(root: string, path: string): Promise<{ id: string; size: number }> {
  const info = await lstat(path, { bigint: true });
  if (!info.isFile() || relative(path, await realpath(path)) !== '') throw unavailable();
  return {
    id: videoId(
      JSON.stringify([
        root,
        path,
        String(info.dev),
        String(info.ino),
        String(info.size),
        String(info.mtimeNs)
      ])
    ),
    size: Number(info.size)
  };
}

export class LocalLibrary {
  private entries = new Map<string, Entry>();
  private partial = false;
  private scanning: { root: string; pending: Promise<LibraryView> } | undefined;

  constructor(private readonly agentDir: string) {}

  private root(): string {
    const root = normalizeWindowsRoot(readDownloadSettings(this.agentDir).downloadRoot);
    if (!isAbsolute(root)) throw new AppError('INVALID_INPUT', '请先设置绝对路径作为下载目录。');
    return resolve(root);
  }

  /** 并发请求复用同一次磁盘遍历 */
  scan(): Promise<LibraryView> {
    const root = this.root();
    if (this.scanning?.root === root) return this.scanning.pending;
    const pending = this.collect(root).finally(() => {
      if (this.scanning?.pending === pending) this.scanning = undefined;
    });
    this.scanning = { root, pending };
    return pending;
  }

  private async collect(root: string): Promise<LibraryView> {
    const entries = new Map<string, Entry>();
    const groups = new Map<string, Group>();
    const { match, folders } = indexRecords(readRecords(this.agentDir));
    let skipped = 0;
    let budget = 30000;
    const visit = async (dir: string, depth: number): Promise<void> => {
      const contents = await readdir(dir, { withFileTypes: true });
      for (const item of contents) {
        if (--budget < 0) return;
        if (item.isSymbolicLink() || item.name.startsWith('.') || item.name.startsWith('$'))
          continue;
        const path = join(dir, item.name);
        try {
          if (item.isDirectory()) {
            if (depth >= 10) {
              skipped++;
              continue;
            }
            if (relative(path, await realpath(path)) === '') await visit(path, depth + 1);
            continue;
          }
          const mime = VIDEO_TYPES.get(extname(path).toLowerCase());
          if (!item.isFile() || !mime) continue;
          const owner = match(path);
          if (owner && owner.status !== 'completed') continue;
          const { id, size } = await identify(root, path);
          if (size === 0) continue;
          const name = relative(root, path);
          const stem = basename(path, extname(path));
          const folder = name.split(sep)[0]!;
          const row =
            owner ??
            (depth > 0
              ? (folders.get(pathKey(dir)) ?? folders.get(pathKey(join(root, folder))))
              : undefined);
          const title = row?.title || (depth === 0 ? looseTitle(stem) : folder);
          const group = row ? 'bgm:' + row.bgmId : (depth === 0 ? 'loose:' : 'dir:') + title;
          const target = owner?.torrentName ? join(owner.savePath, owner.torrentName) : null;
          const child = target ? relative(target, path) : '';
          const { label, order } = episodeOf(stem, child === '' ? owner : undefined);
          const video = {
            id,
            size,
            name,
            label,
            releaseId: owner?.releaseId ?? null,
            progressKey: owner
              ? owner.releaseId + '.' + videoId(child || basename(path))
              : 'local.' + id
          };
          const series = groups.get(group) ?? {
            id: group,
            title,
            image: row?.image ?? null,
            videos: []
          };
          series.videos.push({ ...video, order });
          groups.set(group, series);
          entries.set(id, { root, path, mime, group, video });
        } catch {
          skipped++;
        }
      }
    };
    try {
      if (relative(root, await realpath(root)) !== '') throw unavailable();
      await visit(root, 0);
    } catch {
      throw new AppError(
        'INVALID_INPUT',
        '无法读取下载目录，请检查目录是否存在、可访问且不是链接。'
      );
    }
    if (this.root() !== root) throw unavailable();
    this.entries = entries;
    this.partial = skipped > 0 || budget < 0;
    const series = [...groups.values()]
      .sort((a, b) => collator.compare(a.title, b.title))
      .map(group => ({
        ...group,
        videos: group.videos
          .sort((a, b) => a.order - b.order || collator.compare(a.name, b.name))
          .map(({ id, name, label, size, releaseId, progressKey }) => ({
            id,
            name,
            label,
            size,
            releaseId,
            progressKey
          }))
      }));
    return {
      root,
      series,
      warning:
        budget < 0
          ? '目录过大，仅扫描了前 30000 项。'
          : skipped
            ? '有 ' + skipped + ' 项无法读取或目录过深，已跳过。'
            : null
    };
  }

  /** 按最新目录、任务与文件身份再次验证，前端无法传路径 */
  async source(id: string): Promise<Entry> {
    const entry = this.entries.get(id);
    if (entry?.root !== this.root() || !isInsideRoot(entry.root, entry.path)) throw unavailable();
    try {
      const actual = await identify(entry.root, entry.path);
      const owner = indexRecords(readRecords(this.agentDir)).match(entry.path);
      if (
        actual.id !== id ||
        (owner && owner.status !== 'completed') ||
        (owner?.releaseId ?? null) !== entry.video.releaseId ||
        this.root() !== entry.root
      )
        throw unavailable();
      return entry;
    } catch {
      throw unavailable();
    }
  }

  /** 复核扫描到的视频后打开其父目录 */
  async reveal(
    id: string,
    open = revealFolder
  ): Promise<{ opened: boolean; message: string | null }> {
    const entry = await this.source(id);
    return open(dirname(entry.path));
  }

  /** 只删除用户确认的同组视频，不递归删除目录 */
  async remove(
    ids: string[],
    removeTask: (id: string) => Promise<string | null>
  ): Promise<LibraryDeleteResult> {
    if (!ids.length || ids.length > 500 || new Set(ids).size !== ids.length) throw unavailable();
    const entries = ids.map(id => this.entries.get(id));
    if (entries.some(item => !item || item.group !== entries[0]?.group)) throw unavailable();
    let deleted = 0;
    const tasks = new Map<string, Entry>();
    const messages = new Set<string>();
    for (const id of ids) {
      try {
        const entry = await this.source(id);
        await unlink(entry.path);
        this.entries.delete(id);
        deleted++;
        if (entry.video.releaseId) tasks.set(entry.video.releaseId, entry);
      } catch {
        messages.add('部分文件已变更、被占用或无权删除，请重新扫描。');
      }
    }
    if (this.partial && tasks.size > 0) {
      messages.add('本次扫描未覆盖全部文件，已保留下载任务。');
      tasks.clear();
    }
    const remaining = new Set([...this.entries.values()].map(entry => entry.video.releaseId));
    for (const [task, removed] of tasks) {
      const row = indexRecords(readRecords(this.agentDir)).match(removed.path);
      if (row?.releaseId !== task || row.status !== 'completed' || this.root() !== removed.root)
        continue;
      if (remaining.has(task)) continue;
      try {
        const message = await removeTask(task);
        if (message) messages.add(message);
      } catch {
        messages.add('下载任务清理失败，请检查下载队列。');
      }
    }
    return { deleted, message: [...messages].join(' ') || null };
  }
}
