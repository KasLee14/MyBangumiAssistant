/**
 * 本地播放文件定位
 *
 * 职责：从已完成的单文件任务或合集目录提取视频。
 * 边界：只在下载根和任务目录内解析，不接收浏览器传入的路径。
 */
import { createHash } from 'node:crypto';
import { lstat, readdir, realpath } from 'node:fs/promises';
import { extname, isAbsolute, join, relative } from 'node:path';

import type { DownloadRecord, DownloadVideo } from '@bgm/contract';

import { AppError } from '../error/index.js';
import { normalizeWindowsRoot } from '../qbittorrent/downloads.js';
import { isInsideRoot } from '../qbittorrent/index.js';

export const VIDEO_TYPES = new Map([
  ['.mp4', 'video/mp4'],
  ['.m4v', 'video/mp4'],
  ['.mkv', 'video/x-matroska'],
  ['.webm', 'video/webm'],
  ['.mov', 'video/quicktime']
]);

/** 任务播放与本地资源共用同一个文件标识 */
export function videoId(label: string): string {
  return createHash('sha256').update(label).digest('hex');
}

/** 仅宿主内部持有真实路径 */
interface LocalVideo extends DownloadVideo {
  path: string;
  mime: string;
}

/** 限定任务边界并按集数自然排序 */
export async function localVideos(root: string, record: DownloadRecord): Promise<LocalVideo[]> {
  if (record.status !== 'completed') throw new AppError('INVALID_INPUT', '下载完成后才能播放。');
  const name = record.torrentName;
  if (!name || /[\\/:]/u.test(name) || /[. ]$/u.test(name)) {
    throw new AppError('INVALID_INPUT', '无法确定任务文件名，请查看保存目录。');
  }
  if (!isAbsolute(record.savePath) || !isInsideRoot(root, record.savePath)) {
    throw new AppError('INVALID_INPUT', '保存目录不在当前下载根目录内。');
  }
  const missing = new AppError(
    'INVALID_INPUT',
    '没有找到可播放的视频，请检查文件是否已移动或重命名。'
  );
  try {
    const base = await realpath(normalizeWindowsRoot(root));
    const folder = await realpath(record.savePath);
    if (!isInsideRoot(base, folder)) throw missing;
    const target = join(folder, name);
    const files: LocalVideo[] = [];
    let remaining = 4096;
    const visit = async (path: string, depth: number): Promise<void> => {
      if (--remaining < 0) throw new AppError('INVALID_INPUT', '合集文件过多，无法列出视频。');
      const stat = await lstat(path);
      if (stat.isSymbolicLink()) return;
      if (stat.isDirectory() && depth < 5) {
        for (const entry of await readdir(path, { withFileTypes: true })) {
          if (
            entry.isDirectory() ||
            (entry.isFile() && VIDEO_TYPES.has(extname(entry.name).toLowerCase()))
          ) {
            await visit(join(path, entry.name), depth + 1);
          }
        }
        return;
      }
      const mime = VIDEO_TYPES.get(extname(path).toLowerCase());
      if (!mime || !stat.isFile() || stat.size === 0) return;
      const actual = await realpath(path);
      if (!isInsideRoot(target, actual)) return;
      const label = depth === 0 ? name : relative(target, path);
      const id = videoId(label);
      files.push({ id, name: label, path: actual, mime });
    };
    await visit(target, 0);
    if (files.length === 0) throw missing;
    return files.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }));
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw missing;
  }
}
