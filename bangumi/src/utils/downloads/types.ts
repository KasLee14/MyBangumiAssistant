/**
 * downloads 域内部类型
 *
 * 职责：候选资源、qB 网关与可注入依赖。
 * 边界：只放宿主内部形状，跨端类型在 @bgm/contract。
 */
import type { DownloadRecord, SubscriptionItem } from '@bgm/contract';

import type { AnibtRelease, AnibtResources } from '../anibt/index.js';
import type { AddTorrentInput, DownloadSettings, QbTorrentInfo } from '../qbittorrent/index.js';

/** 带字幕组信息的候选资源 */
export interface DownloadCandidate {
  /** AniBT 资源 */
  release: AnibtRelease;
  /** 字幕组展示名 */
  groupName: string;
  /** 字幕组稳定标识 */
  groupSlug: string;
  /** 标准化集数；无法识别为 null */
  episodeNumber: number | null;
}

/** qBittorrent 网关：客户端与测试替身共用 */
export interface QbGateway {
  /** 探活并取版本 */
  test(): Promise<string>;
  /** 添加种子或磁力 */
  add(input: AddTorrentInput): Promise<string>;
  /** 查询任务 */
  list(hashes?: readonly string[]): Promise<QbTorrentInfo[]>;
  /** 暂停任务 */
  pause(hashes: readonly string[]): Promise<void>;
  /** 继续任务 */
  resume(hashes: readonly string[]): Promise<void>;
  /** 删除任务；deleteFiles 决定是否连文件一起删 */
  delete(hashes: readonly string[], deleteFiles: boolean): Promise<void>;
}

/** 按设置造 qB 网关 */
export type QbFactory = (settings: DownloadSettings, password: string) => QbGateway;

/** 订阅存储：由 web 域注入，downloads 不反向依赖 web */
export interface SubscriptionStore {
  /** 读全部订阅 */
  read(): SubscriptionItem[];
  /** 写全部订阅 */
  write(items: readonly SubscriptionItem[]): void;
  /** 通知浏览器订阅已变 */
  notify(): void;
}

/** 可注入依赖：测试里替换网络与 qB */
export interface DownloadsDeps {
  /** 拉 AniBT 资源 */
  fetchResources?: (bgmId: number) => Promise<AnibtResources>;
  /** 取种子文件 */
  fetchTorrent?: (releaseId: string) => Promise<Buffer | null>;
  /** 造 qB 网关 */
  createQb?: QbFactory;
  /** 在文件管理器里打开目录 */
  reveal?: (path: string) => { opened: boolean; message: string | null };
  /** 当前时间 */
  now?: () => number;
}

/** 规划下载时的已知事实 */
export interface PlanContext {
  /** 当前订阅的 Bangumi 条目 ID */
  bgmId: number;
  /** 本机下载记录 */
  records: readonly DownloadRecord[];
  /** qBittorrent 中现存的 hash，小写十六进制 */
  activeHashes: ReadonlySet<string>;
  /** 用户已移出的资源 ID */
  ignoredReleaseIds: ReadonlySet<string>;
  /** 规则是否还没跑过首次检查 */
  firstRun: boolean;
}

/** 一次自动检查的计划 */
export interface DownloadPlan {
  /** 要提交的候选，按集数递增 */
  candidates: DownloadCandidate[];
  /** 首次检查后是否应标记初始化 */
  initialized: boolean;
}

/** 订阅规则基线的计算方式 */
export interface Baseline {
  /** 基线资源 ID */
  baselineReleaseIds: string[];
  /** 基线时间 */
  baselineAt: number | null;
  /** 初始化时间 */
  initializedAt: number | null;
}

/** 检查一条订阅的中间结果 */
export interface CheckOutcome {
  /** 更新后的订阅 */
  item: SubscriptionItem;
  /** 新增下载数 */
  added: number;
  /** 失败原因 */
  error: string | null;
}
