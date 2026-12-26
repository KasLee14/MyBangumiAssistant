/**
 * 下载业务编排
 *
 * 职责：手动下载、自动追番、去重、记录状态与调度。
 * 边界：qB 通信在 qbittorrent 域；订阅文件经注入的 store 读写。
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import type {
  DownloadAddView,
  DownloadConnectionView,
  DownloadRecord,
  DownloadRemoveView,
  DownloadRevealView,
  DownloadSettingsPayload,
  DownloadSettingsView,
  DownloadsView,
  DownloadTaskView,
  DownloadVideo,
  ResourceListView,
  SubscriptionCheckView,
  SubscriptionDownloadConfig,
  SubscriptionDownloadRule,
  SubscriptionItem,
  SubscriptionOptionsView,
  SubscriptionPayload,
  SubscriptionPreviewPayload,
  SubscriptionPreviewView,
  SubscriptionRefreshView
} from '@bgm/contract';

import { fetchAnimeResources, fetchTorrent, type AnibtResources } from '../anibt/index.js';
import { AppError } from '../error/index.js';
import {
  folderNameFor,
  hasQbPassword,
  isInsideRoot,
  prepareSavePath,
  progressOf,
  QbClient,
  readDownloadSettings,
  readQbPassword,
  settingsFromPayload,
  writeDownloadSettings,
  writeQbPassword,
  type DownloadSettings,
  type QbTorrentInfo
} from '../qbittorrent/index.js';
import {
  baseSubscriptionItem,
  configFromRule,
  normalizeDownloadRule,
  withSnapshot
} from './config.js';
import { hashSetOf, infoHashOfMagnet, infoHashOfTorrent } from './dedupe.js';
import { ignoredIdsOf, ignoreRelease } from './ignored.js';
import { flattenCandidates, optionsOf, planDownloads, previewReleases } from './matcher.js';
import { readRecords, removeRecord, upsertRecord, writeRecords } from './records.js';
import { isDirectory, revealFolder } from './reveal.js';
import { DownloadScheduler } from './scheduler.js';
import type {
  CheckOutcome,
  DownloadCandidate,
  DownloadsDeps,
  QbGateway,
  SubscriptionStore
} from './types.js';
import { localVideos } from './videos.js';

/** 设置文件名；只用来判断是否配置过 */
const SETTINGS_FILE = 'bgm-download-settings.json';

/** 串行检查间隔 */
const CHECK_GAP_MS = 1500;

/** 提交后等 qB 建任务的延迟 */
const SETTLE_MS = 400;

/** 超时后核对任务的延迟 */
const VERIFY_MS = 900;

/** 下载服务入参 */
export interface DownloadsServiceOptions {
  /** 宿主数据目录 */
  agentDir: string;
  /** 订阅存储 */
  store: SubscriptionStore;
  /** 测试注入 */
  deps?: DownloadsDeps;
}

/** 等待一小段时间 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** 取错误文案 */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败。';
}

/** 订阅展示名 */
function titleOf(item: SubscriptionItem): string {
  return item.nameCn.trim() !== ''
    ? item.nameCn.trim()
    : item.name.trim() !== ''
      ? item.name.trim()
      : `#${item.bgmId}`;
}

/** 下载服务 */
export class DownloadsService {
  private readonly agentDir: string;
  private readonly store: SubscriptionStore;
  private readonly fetchResources: (bgmId: number) => Promise<AnibtResources>;
  private readonly fetchTorrentFile: (releaseId: string) => Promise<Buffer | null>;
  private readonly createQb: (settings: DownloadSettings, password: string) => QbGateway;
  private readonly revealPath: (path: string) => { opened: boolean; message: string | null };
  private readonly now: () => number;
  private readonly scheduler = new DownloadScheduler();
  private readonly inflight = new Map<string, Promise<unknown>>();
  private qbCache: { key: string; client: QbGateway } | null = null;
  private readonly resourcesCache = new Map<number, { at: number; resources: AnibtResources }>();
  private connection: DownloadConnectionView = {
    state: 'unknown',
    version: null,
    message: null,
    checkedAt: null
  };
  private checkingAll: Promise<void> | null = null;

  constructor(options: DownloadsServiceOptions) {
    this.agentDir = options.agentDir;
    this.store = options.store;
    this.fetchResources = options.deps?.fetchResources ?? (bgmId => fetchAnimeResources(bgmId));
    this.fetchTorrentFile = options.deps?.fetchTorrent ?? (releaseId => fetchTorrent(releaseId));
    this.createQb =
      options.deps?.createQb ??
      ((settings, password) =>
        new QbClient({
          baseUrl: settings.baseUrl,
          username: settings.username,
          password
        }));
    this.now = options.deps?.now ?? (() => Date.now());
    this.revealPath = options.deps?.reveal ?? revealFolder;
  }

  /** 启动调度；宿主就绪后调用 */
  start(): void {
    this.scheduler.start({
      readSettings: () => readDownloadSettings(this.agentDir),
      run: () => this.checkAll()
    });
  }

  /** 宿主关闭时清理调度 */
  dispose(): void {
    this.scheduler.stop();
  }

  /** 设置变更后重启调度 */
  private restartScheduler(): void {
    this.start();
  }

  /** 是否保存过下载设置 */
  private configured(): boolean {
    return existsSync(join(this.agentDir, SETTINGS_FILE));
  }

  /** 读 60 秒内的资源缓存；弹窗选项与预览共用 */
  private async cachedResources(bgmId: number): Promise<AnibtResources> {
    const hit = this.resourcesCache.get(bgmId);
    if (hit !== undefined && this.now() - hit.at < 60_000) return hit.resources;
    const resources = await this.fetchResources(bgmId);
    this.rememberResources(bgmId, resources);
    return resources;
  }

  /** 记下最近一次完整候选，供预览与手动下载复用 */
  private rememberResources(bgmId: number, resources: AnibtResources): void {
    this.resourcesCache.set(bgmId, { at: this.now(), resources });
  }

  /** 当前设置视图；密码只报是否保存 */
  settingsView(): DownloadSettingsView {
    const settings = readDownloadSettings(this.agentDir);
    return {
      configured: this.configured(),
      baseUrl: settings.baseUrl,
      username: settings.username,
      downloadRoot: settings.downloadRoot,
      category: settings.category,
      autoCheckEnabled: settings.autoCheckEnabled,
      checkIntervalMinutes: settings.checkIntervalMinutes,
      checkOnStartup: settings.checkOnStartup,
      passwordSet: hasQbPassword(this.agentDir),
      connection: { ...this.connection }
    };
  }

  /** 保存设置并立即检查一次连接 */
  async saveSettings(payload: DownloadSettingsPayload): Promise<DownloadSettingsView> {
    const settings = settingsFromPayload(payload);
    writeDownloadSettings(this.agentDir, settings);
    if (payload.password !== undefined) await writeQbPassword(this.agentDir, payload.password);
    this.qbCache = null;
    this.connection = { state: 'unknown', version: null, message: null, checkedAt: null };
    await this.testConnection();
    this.restartScheduler();
    return this.settingsView();
  }

  /** 测试连接；可传未保存的表单值 */ async testConnection(
    payload?: DownloadSettingsPayload
  ): Promise<DownloadConnectionView> {
    let settings: DownloadSettings;
    let password: string | null;
    try {
      if (payload === undefined) {
        settings = readDownloadSettings(this.agentDir);
        password = await readQbPassword(this.agentDir);
      } else {
        settings = settingsFromPayload(payload);
        password =
          payload.password === undefined || payload.password === ''
            ? await readQbPassword(this.agentDir)
            : payload.password;
      }
    } catch (error) {
      this.connection = {
        state: 'failed',
        version: null,
        message: messageOf(error),
        checkedAt: this.now()
      };
      return { ...this.connection };
    }
    try {
      const version = await this.createQb(settings, password ?? '').test();
      this.connection = {
        state: 'connected',
        version,
        message: `已连接 qBittorrent ${version}。`,
        checkedAt: this.now()
      };
    } catch (error) {
      this.connection = {
        state: 'failed',
        version: null,
        message: messageOf(error),
        checkedAt: this.now()
      };
    }
    return { ...this.connection };
  }

  /** 下载页数据；顺带刷新活跃任务状态 */
  async view(): Promise<DownloadsView> {
    const records = await this.syncRecords();
    return {
      settings: this.settingsView(),
      records,
      activeCount: records.filter(
        record => record.status === 'submitted' || record.status === 'downloading'
      ).length,
      fetchedAt: this.now()
    };
  }
  /** 取一个可复用的 qB 网关 */
  private async client(): Promise<QbGateway> {
    if (!this.configured()) {
      throw new AppError(
        'QB_NOT_CONFIGURED',
        '还没有配置 qBittorrent，请先在设置 → 下载设置里填写并测试连接。'
      );
    }
    const settings = readDownloadSettings(this.agentDir);
    const password = (await readQbPassword(this.agentDir)) ?? '';
    const key = createHash('sha1')
      .update(`${settings.baseUrl}|${settings.username}|${password}`)
      .digest('hex');
    if (this.qbCache?.key === key) return this.qbCache.client;
    const client = this.createQb(settings, password);
    this.qbCache = { key, client };
    return client;
  }

  /** 标记连接成功 */
  private markConnected(version: string | null): void {
    this.connection = {
      state: 'connected',
      version: version ?? this.connection.version,
      message: this.connection.message ?? '已连接 qBittorrent。',
      checkedAt: this.now()
    };
  }

  /** 标记连接失败 */
  private markFailed(error: unknown): void {
    this.connection = {
      state: 'failed',
      version: null,
      message: messageOf(error),
      checkedAt: this.now()
    };
  }

  /** 用 qB 的任务状态刷新本机记录 */
  private async syncRecords(): Promise<DownloadRecord[]> {
    const records = readRecords(this.agentDir);
    const active = records.some(
      record =>
        record.status === 'submitted' ||
        record.status === 'downloading' ||
        record.status === 'paused'
    );
    if (!active || !this.configured()) return records;
    let torrents: QbTorrentInfo[];
    try {
      const client = await this.client();
      torrents = await client.list();
      this.markConnected(null);
    } catch (error) {
      this.markFailed(error);
      return records;
    }
    const byHash = new Map(torrents.map(torrent => [torrent.hash.toLowerCase(), torrent]));
    let changed = false;
    const next = records.map(record => {
      if (record.infoHash === null) return record;
      if (record.status === 'completed' || record.status === 'failed') return record;
      const info = byHash.get(record.infoHash);
      if (info === undefined) {
        changed = true;
        return {
          ...record,
          status: 'failed' as const,
          failureStage: 'task' as const,
          error: 'qBittorrent 中已找不到这个任务。'
        };
      }
      const status = progressOf(info);
      if (
        record.status === status.status &&
        record.progress === status.progress &&
        record.torrentName === info.name
      ) {
        return record;
      }
      changed = true;
      return {
        ...record,
        status: status.status,
        progress: status.progress,
        torrentName: info.name,
        failureStage: status.status === 'failed' ? ('task' as const) : null,
        error: status.status === 'failed' ? 'qBittorrent 报告任务出错。' : null
      };
    });
    if (changed) writeRecords(this.agentDir, next);
    return next;
  }

  /** 手动下载一条资源；未订阅的番剧也能直接下载 */
  async addManual(
    bgmId: number,
    releaseId: string,
    meta?: { title?: string; image?: string | null }
  ): Promise<DownloadAddView> {
    if (!this.configured()) {
      throw new AppError(
        'QB_NOT_CONFIGURED',
        '还没有配置 qBittorrent，请先在设置 → 下载设置里填写并测试连接。'
      );
    }
    const item = this.targetOf(bgmId, meta);
    const existing = readRecords(this.agentDir).find(
      record => record.releaseId === releaseId && record.status !== 'failed'
    );
    if (existing !== undefined) return { record: existing, existing: true };
    const resources = await this.cachedResources(bgmId);
    const candidate = flattenCandidates(resources).find(
      entry => entry.release.releaseId === releaseId
    );
    if (candidate === undefined) {
      throw new AppError(
        'RELEASE_NOT_FOUND',
        'AniBT 当前可获取范围内找不到这条资源，请检查更新后再试。'
      );
    }
    return await this.queue(item, candidate, 'manual');
  }

  /** 一部番剧当前可获取的全部资源；与订阅无关 */
  async resources(bgmId: number): Promise<ResourceListView> {
    const resources = await this.cachedResources(bgmId);
    const options = optionsOf(resources);
    const releases = flattenCandidates(resources)
      .map(candidate => ({
        releaseId: candidate.release.releaseId,
        title: candidate.release.title,
        episode: candidate.release.episodeKey,
        episodeNumber: candidate.episodeNumber,
        size: candidate.release.size,
        magnet: candidate.release.magnet,
        groupName: candidate.groupName,
        resolution: candidate.release.resolution,
        subtitle: candidate.release.subtitle,
        publishedAt: candidate.release.publishedAt
      }))
      .sort((left, right) => (right.publishedAt ?? 0) - (left.publishedAt ?? 0))
      .slice(0, 400);
    return {
      bgmId,
      state: resources.state,
      releases,
      groups: options.groups,
      resolutions: options.resolutions,
      subtitles: options.subtitles,
      episodeRange: options.episodeRange,
      availableCount: options.availableCount,
      fetchedAt: this.now()
    };
  }

  /** 暂停一条任务 */
  async pause(releaseId: string): Promise<DownloadTaskView> {
    const record = this.requireRecord(releaseId);
    return await this.control(record, 'pause');
  }

  /** 继续一条任务 */
  async resume(releaseId: string): Promise<DownloadTaskView> {
    const record = this.requireRecord(releaseId);
    return await this.control(record, 'resume');
  }

  /** 重试一条失败任务：qB 里还有任务就继续，否则重新提交 */
  async retry(releaseId: string): Promise<DownloadAddView> {
    const record = this.requireRecord(releaseId);
    if (!this.configured()) {
      throw new AppError(
        'QB_NOT_CONFIGURED',
        '还没有配置 qBittorrent，请先在设置 → 下载设置里填写并测试连接。'
      );
    }
    const hash = record.infoHash;
    if (hash !== null) {
      const client = await this.client();
      const found = await client.list([hash]).catch((): QbTorrentInfo[] => []);
      const info = found[0];
      if (info !== undefined) {
        await client.resume([hash]);
        const status = progressOf(info);
        const next: DownloadRecord = {
          ...record,
          status: status.status === 'completed' ? 'completed' : 'downloading',
          progress: status.progress,
          failureStage: null,
          error: null,
          torrentName: info.name
        };
        upsertRecord(this.agentDir, next);
        this.store.notify();
        return { record: next, existing: true };
      }
    }
    const resources = await this.cachedResources(record.bgmId);
    const candidate = flattenCandidates(resources).find(
      entry => entry.release.releaseId === releaseId
    );
    if (candidate === undefined) {
      throw new AppError('RELEASE_NOT_FOUND', '这条资源已从 AniBT 可获取范围内消失，无法重试。');
    }
    return await this.queue(this.targetOf(record.bgmId), candidate, record.source);
  }

  /** 移出一条任务：删本机记录，并尽量删掉 qBittorrent 里的任务 */
  async remove(releaseId: string, deleteFiles: boolean): Promise<DownloadRemoveView> {
    const record = this.requireRecord(releaseId);
    let removedTask = false;
    let message: string | null = null;
    if (record.infoHash !== null && this.configured()) {
      try {
        const client = await this.client();
        await client.delete([record.infoHash], deleteFiles);
        this.markConnected(null);
        removedTask = true;
      } catch (error) {
        this.markFailed(error);
        message = `已从列表移除，但 qBittorrent 里的任务没能删掉：${messageOf(error)}`;
      }
    } else if (!this.configured()) {
      message = '还没有配置 qBittorrent，只移除了本机记录。';
    }
    removeRecord(this.agentDir, releaseId);
    ignoreRelease(this.agentDir, record.bgmId, releaseId);
    this.store.notify();
    return { removed: true, removedTask, message };
  }

  /** 列出当前任务的视频，不返回路径 */
  async videos(releaseId: string): Promise<DownloadVideo[]> {
    const files = await localVideos(
      readDownloadSettings(this.agentDir).downloadRoot,
      this.requireRecord(releaseId)
    );
    return files.map(({ id, name }) => ({ id, name }));
  }

  /** 每次取流重新核对记录、目录和文件标识 */
  async videoSource(releaseId: string, id: string): Promise<{ path: string; mime: string }> {
    const files = await localVideos(
      readDownloadSettings(this.agentDir).downloadRoot,
      this.requireRecord(releaseId)
    );
    const file = files.find(item => item.id === id);
    if (!file) throw new AppError('INVALID_INPUT', '视频已移除，请重新选择。');
    return file;
  }

  /** 在文件管理器里定位一条任务的保存目录 */
  reveal(releaseId: string): DownloadRevealView {
    const record = this.requireRecord(releaseId);
    const path = record.savePath;
    if (path === '') return { path, opened: false, message: '这条任务还没有保存目录。' };
    const root = readDownloadSettings(this.agentDir).downloadRoot;
    if (!isInsideRoot(root, path)) {
      return { path, opened: false, message: '保存目录不在当前下载根目录内。' };
    }
    if (!isDirectory(path)) {
      return { path, opened: false, message: '保存目录还不存在，任务可能还在排队。' };
    }
    const result = this.revealPath(path);
    return { path, opened: result.opened, message: result.message };
  }

  /** 取一条记录，不存在时抛错 */
  private requireRecord(releaseId: string): DownloadRecord {
    const record = readRecords(this.agentDir).find(entry => entry.releaseId === releaseId);
    if (record === undefined) throw new AppError('DOWNLOAD_NOT_FOUND', '找不到这条下载记录。');
    return record;
  }

  /** 暂停或继续一条任务并回写状态 */
  private async control(
    record: DownloadRecord,
    action: 'pause' | 'resume'
  ): Promise<DownloadTaskView> {
    if (!this.configured()) {
      throw new AppError(
        'QB_NOT_CONFIGURED',
        '还没有配置 qBittorrent，请先在设置 → 下载设置里填写并测试连接。'
      );
    }
    const hash = record.infoHash;
    if (hash === null) {
      throw new AppError('DOWNLOAD_NO_TASK', '这条记录还没有关联到 qBittorrent 任务。');
    }
    try {
      const client = await this.client();
      if (action === 'pause') await client.pause([hash]);
      else await client.resume([hash]);
      this.markConnected(null);
      const found = await client.list([hash]).catch((): QbTorrentInfo[] => []);
      const info = found[0];
      const status = info === undefined ? null : progressOf(info);
      const next: DownloadRecord = {
        ...record,
        status: status?.status ?? (action === 'pause' ? 'paused' : 'downloading'),
        progress: status?.progress ?? record.progress,
        failureStage: null,
        error: null,
        torrentName: info?.name ?? record.torrentName
      };
      upsertRecord(this.agentDir, next);
      this.store.notify();
      return { record: next, message: null };
    } catch (error) {
      this.markFailed(error);
      return { record, message: messageOf(error) };
    }
  }

  /** 下载目标：优先用已有订阅，没有就造一个临时目标 */
  private targetOf(
    bgmId: number,
    meta?: { title?: string; image?: string | null }
  ): SubscriptionItem {
    const found = this.store.read().find(entry => entry.bgmId === bgmId);
    if (found !== undefined) return found;
    return {
      bgmId,
      name: (meta?.title ?? '').trim(),
      nameCn: '',
      image: meta?.image ?? null,
      addedAt: this.now(),
      lastCheckedAt: null,
      state: 'ok',
      download: null,
      lastError: null,
      releases: []
    };
  }

  /** 新增订阅；带规则时建立基线并立即检查 */
  async addSubscription(payload: SubscriptionPayload): Promise<SubscriptionItem> {
    const bgmId = payload.bgmId;
    if (!Number.isInteger(bgmId) || bgmId <= 0) {
      throw new AppError('INVALID_INPUT', 'bgmId 必须是正整数。');
    }
    const items = this.store.read();
    const previous = items.find(item => item.bgmId === bgmId);
    const base = baseSubscriptionItem(payload);
    let item: SubscriptionItem = {
      ...base,
      addedAt: previous?.addedAt ?? base.addedAt,
      download:
        payload.download === undefined
          ? (previous?.download ?? null)
          : payload.download === null
            ? null
            : null
    };
    let resources: AnibtResources | null = null;
    try {
      resources = await this.fetchResources(bgmId);
      this.rememberResources(bgmId, resources);
      item = withSnapshot(item, resources, this.now());
    } catch (error) {
      item = { ...item, state: 'failed', lastError: messageOf(error) };
    }
    const rule = normalizeDownloadRule(payload.download);
    if (rule?.enabled === true) {
      item = { ...item, download: this.initialConfig(rule, resources) };
    } else if (payload.download !== undefined) {
      item = { ...item, download: null };
    }
    this.upsertItem(item);
    if (item.download === null || resources === null) return item;
    return (await this.checkWith(item, resources)).item;
  }

  /** 修改订阅下载规则 */
  async updateSubscriptionDownload(
    bgmId: number,
    rule: SubscriptionDownloadRule | null
  ): Promise<SubscriptionCheckView> {
    const item = this.store.read().find(entry => entry.bgmId === bgmId);
    if (item === undefined) throw new AppError('SUBSCRIPTION_NOT_FOUND', '订阅不存在。');
    if (!rule?.enabled) {
      const next = { ...item, download: null, lastError: null };
      this.saveItem(next);
      return { item: next, added: 0, error: null };
    }
    let resources: AnibtResources;
    try {
      resources = await this.fetchResources(bgmId);
    } catch (error) {
      const next = { ...item, lastError: messageOf(error) };
      this.saveItem(next);
      return { item: next, added: 0, error: messageOf(error) };
    }
    const next = withSnapshot(
      { ...item, download: this.initialConfig(rule, resources) },
      resources,
      this.now()
    );
    this.saveItem(next);
    return await this.checkWith(next, resources);
  }

  /** 立即检查一条订阅 */
  async checkSubscription(bgmId: number): Promise<SubscriptionCheckView> {
    const item = this.store.read().find(entry => entry.bgmId === bgmId);
    if (item === undefined) throw new AppError('SUBSCRIPTION_NOT_FOUND', '订阅不存在。');
    let resources: AnibtResources;
    try {
      resources = await this.fetchResources(bgmId);
      this.rememberResources(bgmId, resources);
    } catch (error) {
      const next = { ...item, state: 'failed' as const, lastError: messageOf(error) };
      this.saveItem(next);
      return { item: next, added: 0, error: messageOf(error) };
    }
    return await this.checkWith(item, resources);
  }

  /** 手动刷新前 N 条订阅快照；不提交下载 */
  async refresh(limit = 10): Promise<SubscriptionRefreshView> {
    const items = this.store.read();
    const size = Math.max(1, Math.min(limit, 30));
    const targets = [...items]
      .sort((left, right) => (left.lastCheckedAt ?? 0) - (right.lastCheckedAt ?? 0))
      .slice(0, size);
    let refreshed = 0;
    let failed = 0;
    for (let index = 0; index < targets.length; index += 1) {
      const target = targets[index]!;
      try {
        const resources = await this.fetchResources(target.bgmId);
        const next = withSnapshot(target, resources, this.now());
        this.rememberResources(target.bgmId, resources);
        this.saveItem({ ...next, lastError: null });
        refreshed += 1;
      } catch (error) {
        failed += 1;
        this.failItem(target, messageOf(error));
      }
      if (index < targets.length - 1) await delay(CHECK_GAP_MS);
    }
    return { items: this.store.read(), refreshed, failed, downloaded: 0 };
  }

  /** 跑一轮全部自动订阅；上一轮未结束时复用 */
  checkAll(): Promise<void> {
    if (this.checkingAll !== null) return this.checkingAll;
    this.checkingAll = (async () => {
      const settings = readDownloadSettings(this.agentDir);
      if (!settings.autoCheckEnabled) return;
      const targets = this.store.read().filter(item => item.download?.enabled === true);
      for (const target of targets) {
        try {
          const resources = await this.fetchResources(target.bgmId);
          await this.checkWith(target, resources);
        } catch (error) {
          this.failItem(target, messageOf(error));
        }
        await delay(CHECK_GAP_MS);
      }
    })().finally(() => {
      this.checkingAll = null;
    });
    return this.checkingAll;
  }

  /** 弹窗选项 */
  async options(bgmId: number): Promise<SubscriptionOptionsView> {
    const resources = await this.cachedResources(bgmId);
    return { bgmId, ...optionsOf(resources) };
  }

  /** 规则预览；顺带算出保存后本次会新增多少任务 */
  async preview(payload: SubscriptionPreviewPayload): Promise<SubscriptionPreviewView> {
    const resources = await this.cachedResources(payload.bgmId);
    const view = previewReleases(resources, payload.download);
    const config = this.initialConfig(payload.download, resources);
    const plan = planDownloads(config, flattenCandidates(resources), {
      bgmId: payload.bgmId,
      records: readRecords(this.agentDir),
      activeHashes: new Set(),
      ignoredReleaseIds: new Set(),
      firstRun: config.initializedAt === null
    });
    const additions = plan.candidates.length;
    return {
      ...view,
      additions,
      skipped: Math.max(0, view.matched - additions)
    };
  }

  /** 按范围建立基线 */
  private initialConfig(
    rule: SubscriptionDownloadRule,
    resources: AnibtResources | null
  ): SubscriptionDownloadConfig {
    const now = this.now();
    const ids =
      resources === null
        ? []
        : flattenCandidates(resources).map(candidate => candidate.release.releaseId);
    if (rule.scope === 'future') return configFromRule(rule, ids, now, now);
    if (rule.scope === 'latest') return configFromRule(rule, ids, now, null);
    return configFromRule(rule, [], null, null);
  }

  /** 检查一条订阅并提交新集；同一订阅的并发检查共用一次 */
  private async checkWith(
    item: SubscriptionItem,
    resources: AnibtResources
  ): Promise<CheckOutcome> {
    const key = `check:${item.bgmId}`;
    const running = this.inflight.get(key);
    if (running !== undefined) return (await running) as CheckOutcome;
    const pending = this.checkCore(item, resources).finally(() => {
      this.inflight.delete(key);
    });
    this.inflight.set(key, pending);
    return await pending;
  }

  /** 单次检查的实际逻辑 */
  private async checkCore(
    item: SubscriptionItem,
    resources: AnibtResources
  ): Promise<CheckOutcome> {
    const now = this.now();
    this.rememberResources(item.bgmId, resources);
    let next = withSnapshot(item, resources, now);
    const config = next.download;
    if (!config?.enabled) {
      next = { ...next, lastError: null };
      this.saveItem(next);
      return { item: next, added: 0, error: null };
    }
    if (!this.configured()) {
      const error = '还没有配置 qBittorrent，自动下载已暂停。';
      next = { ...next, lastError: error };
      this.saveItem(next);
      return { item: next, added: 0, error };
    }
    let activeHashes: Set<string>;
    try {
      const client = await this.client();
      const torrents = await client.list();
      activeHashes = hashSetOf(torrents);
      this.markConnected(null);
    } catch (error) {
      const message = messageOf(error);
      this.markFailed(error);
      next = { ...next, lastError: message };
      this.saveItem(next);
      return { item: next, added: 0, error: message };
    }
    const records = readRecords(this.agentDir);
    const plan = planDownloads(config, flattenCandidates(resources), {
      bgmId: item.bgmId,
      records,
      activeHashes,
      ignoredReleaseIds: ignoredIdsOf(this.agentDir, item.bgmId),
      firstRun: config.initializedAt === null
    });
    let added = 0;
    let failed = 0;
    let lastError: string | null = null;
    for (const candidate of plan.candidates) {
      const result = await this.queue(next, candidate, 'auto', activeHashes);
      if (result.record.status === 'failed') {
        failed += 1;
        lastError = result.record.error ?? '添加下载失败。';
        continue;
      }
      if (!result.existing) added += 1;
      if (result.record.infoHash !== null) activeHashes.add(result.record.infoHash);
    }
    if (
      config.initializedAt === null &&
      plan.initialized &&
      plan.candidates.length > 0 &&
      failed === 0
    ) {
      next = {
        ...next,
        download: { ...config, initializedAt: now }
      };
    }
    next = { ...next, lastError };
    this.saveItem(next);
    return { item: next, added, error: lastError };
  }

  /** 提交一条候选；同 releaseId 的并发调用共用一个结果 */
  private async queue(
    item: SubscriptionItem,
    candidate: DownloadCandidate,
    source: 'manual' | 'auto',
    knownHashes?: Set<string>
  ): Promise<DownloadAddView> {
    const key = `add:${item.bgmId}:${candidate.release.releaseId}`;
    const running = this.inflight.get(key);
    if (running !== undefined) return (await running) as DownloadAddView;
    const pending = this.submit(item, candidate, source, knownHashes).finally(() => {
      this.inflight.delete(key);
    });
    this.inflight.set(key, pending);
    return await pending;
  }

  /** 真正提交一条候选 */
  private async submit(
    item: SubscriptionItem,
    candidate: DownloadCandidate,
    source: 'manual' | 'auto',
    knownHashes?: Set<string>
  ): Promise<DownloadAddView> {
    const release = candidate.release;
    const existingRecord = readRecords(this.agentDir).find(
      record => record.releaseId === release.releaseId && record.status !== 'failed'
    );
    if (existingRecord !== undefined) return { record: existingRecord, existing: true };
    const settings = readDownloadSettings(this.agentDir);
    const magnetHash = release.magnet === null ? null : infoHashOfMagnet(release.magnet);
    if (magnetHash !== null && knownHashes?.has(magnetHash) === true) {
      const record = this.buildRecord(
        item,
        candidate,
        '',
        magnetHash,
        source,
        'submitted',
        0,
        null
      );
      upsertRecord(this.agentDir, record);
      this.store.notify();
      return { record, existing: true };
    }
    const client = await this.client();
    if (knownHashes === undefined) {
      const torrents = await client.list();
      const hashes = hashSetOf(torrents);
      if (magnetHash !== null && hashes.has(magnetHash)) {
        const info = torrents.find(torrent => torrent.hash === magnetHash);
        const status = info === undefined ? null : progressOf(info);
        const record = this.buildRecord(
          item,
          candidate,
          info?.savePath ?? '',
          magnetHash,
          source,
          status?.status ?? 'submitted',
          status?.progress ?? 0,
          null,
          info?.name ?? null
        );
        upsertRecord(this.agentDir, record);
        this.store.notify();
        return { record, existing: true };
      }
    }
    const title = titleOf(item);
    const clash = this.store
      .read()
      .some(other => other.bgmId !== item.bgmId && titleOf(other) === title);
    let savePath = '';
    try {
      savePath = prepareSavePath(
        settings.downloadRoot,
        item.download?.savePath ?? null,
        folderNameFor(clash ? `${title} [${item.bgmId}]` : title, item.bgmId)
      );
    } catch (error) {
      return {
        record: this.failedRecord(item, candidate, source, messageOf(error)),
        existing: false
      };
    }
    let torrent: Buffer | null = null;
    try {
      torrent = await this.fetchTorrentFile(release.releaseId);
    } catch {
      torrent = null;
    }
    const hash = torrent === null ? magnetHash : (infoHashOfTorrent(torrent) ?? magnetHash);
    if (torrent === null && release.magnet === null) {
      return {
        record: this.failedRecord(
          item,
          candidate,
          source,
          '种子获取失败，且这条资源没有可用的磁力链接。',
          savePath
        ),
        existing: false
      };
    }
    try {
      await client.add({
        ...(torrent === null ? {} : { torrent }),
        ...(torrent === null && release.magnet !== null ? { magnet: release.magnet } : {}),
        savePath,
        category: settings.category
      });
    } catch (error) {
      if (error instanceof AppError && error.code === 'QB_TIMEOUT' && hash !== null) {
        await delay(VERIFY_MS);
        const found = await client.list([hash]).catch(() => []);
        const info = found[0];
        if (info !== undefined) {
          const status = progressOf(info);
          const record = this.buildRecord(
            item,
            candidate,
            savePath,
            hash,
            source,
            status.status,
            status.progress,
            null,
            info.name
          );
          upsertRecord(this.agentDir, record);
          this.store.notify();
          return { record, existing: false };
        }
      }
      return {
        record: this.failedRecord(item, candidate, source, messageOf(error), savePath, hash),
        existing: false
      };
    }
    await delay(SETTLE_MS);
    const found = hash === null ? [] : await client.list([hash]).catch((): QbTorrentInfo[] => []);
    const info = found[0];
    const status = info === undefined ? null : progressOf(info);
    const record = this.buildRecord(
      item,
      candidate,
      savePath,
      hash,
      source,
      status?.status ?? 'submitted',
      status?.progress ?? 0,
      null,
      info?.name ?? null
    );
    upsertRecord(this.agentDir, record);
    this.store.notify();
    return { record, existing: false };
  }

  /** 造一条新记录 */
  private buildRecord(
    item: SubscriptionItem,
    candidate: DownloadCandidate,
    savePath: string,
    hash: string | null,
    source: 'manual' | 'auto',
    status: DownloadRecord['status'],
    progress: number,
    error: string | null,
    torrentName: string | null = null,
    failureStage: DownloadRecord['failureStage'] = null
  ): DownloadRecord {
    return {
      bgmId: item.bgmId,
      title: titleOf(item),
      image: item.image,
      releaseId: candidate.release.releaseId,
      releaseTitle: candidate.release.title,
      groupName: candidate.groupName,
      resolution: candidate.release.resolution,
      size: candidate.release.size,
      episode: candidate.release.episodeKey,
      episodeNumber: candidate.episodeNumber,
      infoHash: hash,
      savePath,
      category: readDownloadSettings(this.agentDir).category,
      addedAt: this.now(),
      status,
      progress,
      error,
      failureStage,
      torrentName,
      source
    };
  }

  /** 造并写入一条失败记录；之后可重试 */
  private failedRecord(
    item: SubscriptionItem,
    candidate: DownloadCandidate,
    source: 'manual' | 'auto',
    error: string,
    savePath = '',
    hash: string | null = null,
    failureStage: DownloadRecord['failureStage'] = 'add'
  ): DownloadRecord {
    const record = this.buildRecord(
      item,
      candidate,
      savePath,
      hash,
      source,
      'failed',
      0,
      error,
      null,
      failureStage
    );
    upsertRecord(this.agentDir, record);
    this.store.notify();
    return record;
  }

  /** 新增或替换一条订阅并通知界面 */
  private upsertItem(item: SubscriptionItem): void {
    const items = this.store.read();
    const next = items.some(entry => entry.bgmId === item.bgmId)
      ? items.map(entry => (entry.bgmId === item.bgmId ? item : entry))
      : [item, ...items];
    this.store.write(next);
    this.store.notify();
  }

  /** 替换一条订阅并通知界面 */
  private saveItem(item: SubscriptionItem): void {
    const items = this.store.read();
    if (!items.some(entry => entry.bgmId === item.bgmId)) return;
    this.store.write(items.map(entry => (entry.bgmId === item.bgmId ? item : entry)));
    this.store.notify();
  }

  /** 检查失败时保留旧快照并写错误 */
  private failItem(item: SubscriptionItem, error: string): void {
    const current = this.store.read().find(entry => entry.bgmId === item.bgmId);
    if (current === undefined) return;
    this.saveItem({ ...current, lastError: error });
  }
}
