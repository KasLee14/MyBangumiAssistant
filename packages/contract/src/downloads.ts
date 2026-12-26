/**
 * 下载与自动追番契约
 *
 * 职责：qBittorrent 设置、订阅下载规则与下载记录的跨端形状。
 * 边界：只放类型；持久化与网络都在宿主。
 */
import type { SubscriptionItem, SubscriptionRelease } from './protocol.js';

/** qBittorrent 连接状态 */
export type DownloadConnectionState = 'unknown' | 'connected' | 'failed';

/** 一次连接检查的结果；不含账号密码 */
export interface DownloadConnectionView {
  /** 连接状态 */
  state: DownloadConnectionState;
  /** qBittorrent 版本；未连接为 null */
  version: string | null;
  /** 失败原因或成功说明 */
  message: string | null;
  /** 检查时间（毫秒时间戳） */
  checkedAt: number | null;
}

/** 下载设置视图；密码只回传是否已保存 */
export interface DownloadSettingsView {
  /** 是否已保存过下载设置 */
  configured: boolean;
  /** qBittorrent Web UI 地址 */
  baseUrl: string;
  /** Web UI 用户名 */
  username: string;
  /** 下载根目录 */
  downloadRoot: string;
  /** qBittorrent 分类 */
  category: string;
  /** 是否开启定时检查 */
  autoCheckEnabled: boolean;
  /** 检查间隔（分钟） */
  checkIntervalMinutes: number;
  /** 启动时是否检查一次 */
  checkOnStartup: boolean;
  /** 是否已保存密码 */
  passwordSet: boolean;
  /** 最近一次连接检查 */
  connection: DownloadConnectionView;
}

/** 保存下载设置的入参；password 缺省表示保持原密码 */
export interface DownloadSettingsPayload {
  /** qBittorrent Web UI 地址 */
  baseUrl: string;
  /** Web UI 用户名 */
  username: string;
  /** Web UI 密码；不填表示不修改 */
  password?: string;
  /** 下载根目录 */
  downloadRoot: string;
  /** 下载分类 */
  category: string;
  /** 是否开启定时检查 */
  autoCheckEnabled: boolean;
  /** 检查间隔（分钟） */
  checkIntervalMinutes: number;
  /** 启动时是否检查 */
  checkOnStartup: boolean;
}

/** 订阅下载范围：仅新集、当前最新一集起、指定集数起 */
export type DownloadScope = 'future' | 'latest' | 'from';

/** 用户可编辑的订阅下载规则 */
export interface SubscriptionDownloadRule {
  /** 是否开启自动下载 */
  enabled: boolean;
  /** 指定字幕组名；null 表示不限 */
  groupName: string | null;
  /** 分辨率，如 1080p；null 表示不限 */
  resolution: string | null;
  /** 字幕类型；null 表示不限 */
  subtitle: string | null;
  /** 下载范围 */
  scope: DownloadScope;
  /** 起始集数；scope 为 from 时生效 */
  startEpisode: number | null;
  /** 自定义保存目录；null 表示按番名生成 */
  savePath: string | null;
  /** 必须包含的关键词，空格或逗号分隔 */
  includeKeywords: string;
  /** 需要排除的关键词，空格或逗号分隔 */
  excludeKeywords: string;
}

/** 落盘的订阅下载配置：规则加上资源基线 */
export interface SubscriptionDownloadConfig extends SubscriptionDownloadRule {
  /** 开启时已有的资源 ID，用于仅追踪新集 */
  baselineReleaseIds: string[];
  /** 建立基线的时间（毫秒时间戳） */
  baselineAt: number | null;
  /** 首次自动检查完成的时间；null 表示还没初始化 */
  initializedAt: number | null;
}

/** 一条下载记录的状态 */
export type DownloadRecordStatus = 'submitted' | 'downloading' | 'completed' | 'paused' | 'failed';

/** 下载来源：手动点选或自动追番 */
export type DownloadSource = 'manual' | 'auto';

/** 失败发生在提交阶段还是任务阶段 */
export type DownloadFailureStage = 'add' | 'task';

/** 一条下载记录 */
export interface DownloadRecord {
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 番剧名 */
  title: string;
  /** 番剧封面；未知为 null */
  image: string | null;
  /** AniBT 资源 ID */
  releaseId: string;
  /** 资源标题 */
  releaseTitle: string;
  /** 字幕组名 */
  groupName: string | null;
  /** 分辨率，如 1080p */
  resolution: string | null;
  /** 资源体积（字节）；未知为 null */
  size: number | null;
  /** 原始集数键 */
  episode: string | null;
  /** 标准化集数；无法识别为 null */
  episodeNumber: number | null;
  /** Torrent Info Hash；未知为 null */
  infoHash: string | null;
  /** 保存目录 */
  savePath: string;
  /** qBittorrent 分类 */
  category: string;
  /** 添加时间（毫秒时间戳） */
  addedAt: number;
  /** 当前状态 */
  status: DownloadRecordStatus;
  /** 进度 0–1 */
  progress: number;
  /** 最近一次错误 */
  error: string | null;
  /** 失败阶段；非失败状态为 null */
  failureStage: DownloadFailureStage | null;
  /** qBittorrent 里的任务名 */
  torrentName: string | null;
  /** 手动还是自动 */
  source: DownloadSource;
}

/** 已完成任务中的本地视频 */
export interface DownloadVideo {
  /** 任务内文件标识 */
  id: string;
  /** 视频显示名 */
  name: string;
}

/** 下载根目录中的视频，name 为相对路径 */
export interface LibraryVideo extends DownloadVideo {
  /** 文件字节数 */
  size: number;
  /** 集号或文件标题 */
  label: string;
  /** 对应下载任务 */
  releaseId: string | null;
  /** 与任务播放共用的续播键 */
  progressKey: string;
}

/** 一部番剧的本地文件 */
export interface LibrarySeries {
  /** 归组键 */
  id: string;
  /** 番名 */
  title: string;
  /** 本机记录的封面 */
  image: string | null;
  /** 按集数排序的文件 */
  videos: LibraryVideo[];
}

/** 当前下载目录的扫描结果 */
export interface LibraryView {
  /** 当前下载目录 */
  root: string;
  /** 按番剧归组的视频 */
  series: LibrarySeries[];
  /** 跳过不可访问目录等提示 */
  warning: string | null;
}

/** 仅删除确认过的视频 */
export interface LibraryDeleteResult {
  /** 已删除的文件数 */
  deleted: number;
  /** 未能完成的操作 */
  message: string | null;
}

/** 下载页数据：设置、记录与活跃任务数 */
export interface DownloadsView {
  /** 下载设置 */
  settings: DownloadSettingsView;
  /** 最近的下载记录，按添加时间倒序 */
  records: DownloadRecord[];
  /** 未完成的任务数 */
  activeCount: number;
  /** 读取时间（毫秒时间戳） */
  fetchedAt: number;
}

/** 手动下载一条资源 */
export interface DownloadAddPayload {
  /** Bangumi 条目 ID */
  bgmId: number;
  /** AniBT 资源 ID */
  releaseId: string;
  /** 番剧展示名；未订阅时用于记录与目录名 */
  title?: string;
  /** 番剧封面；未订阅时用于记录 */
  image?: string | null;
}

/** 手动下载结果 */
export interface DownloadAddView {
  /** 新写入的记录 */
  record: DownloadRecord;
  /** 是否命中了已有任务 */
  existing: boolean;
}

/** 单条任务的暂停、继续与重试入参 */
export interface DownloadTaskPayload {
  /** AniBT 资源 ID */
  releaseId: string;
}

/** 一次任务操作后的记录 */
export interface DownloadTaskView {
  /** 更新后的记录 */
  record: DownloadRecord;
  /** 状态说明；成功为 null */
  message: string | null;
}

/** 打开保存目录的结果 */
export interface DownloadRevealView {
  /** 记录里的保存目录 */
  path: string;
  /** 是否已交给系统文件管理器 */
  opened: boolean;
  /** 失败原因；成功为 null */
  message: string | null;
}

/** 移出一条任务的结果 */
export interface DownloadRemoveView {
  /** 是否已从记录里移除 */
  removed: boolean;
  /** 是否同时删除了 qBittorrent 任务 */
  removedTask: boolean;
  /** 状态说明；成功为 null */
  message: string | null;
}

/** 修改订阅下载规则 */
export interface SubscriptionUpdatePayload {
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 新规则；null 表示关闭自动下载 */
  download: SubscriptionDownloadRule | null;
}

/** 一个字幕组选项 */
export interface SubscriptionGroupOption {
  /** 字幕组展示名 */
  name: string;
  /** 字幕组稳定标识 */
  slug: string;
  /** 当前可获取的资源条数 */
  count: number;
}

/** 添加订阅弹窗需要的可选项 */
export interface SubscriptionOptionsView {
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 当前可获取的字幕组 */
  groups: SubscriptionGroupOption[];
  /** 当前可获取的分辨率 */
  resolutions: string[];
  /** 当前可获取的字幕类型 */
  subtitles: string[];
  /** 当前可获取的集数范围 */
  episodeRange: {
    /** 最小集数；没有可识别集数为 null */
    earliest: number | null;
    /** 最大集数 */
    latest: number | null;
  };
  /** 当前可获取的资源总数 */
  availableCount: number;
}

/** 规则预览的入参 */
export interface SubscriptionPreviewPayload {
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 待预览的规则 */
  download: SubscriptionDownloadRule;
}

/** 规则预览结果 */
export interface SubscriptionPreviewView {
  /** 命中的资源，按发布时间倒序，最多 12 条 */
  releases: SubscriptionRelease[];
  /** 命中总数 */
  matched: number;
  /** 是否只展示了前 12 条 */
  truncated: boolean;
  /** 保存后本次实际会新增的下载数 */
  additions: number;
  /** 命中但会被跳过的数量：已存在任务或不在范围内 */
  skipped: number;
}

/** 资源列表的入参 */
export interface ResourceListPayload {
  /** Bangumi 条目 ID */
  bgmId: number;
}

/**
 * 一部番剧当前可获取的全部资源。
 *
 * 与订阅无关：没订阅也能浏览与手动下载，列表来自 AniBT 实况。
 */
export interface ResourceListView {
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 收录状态：有发布、已收录无发布、未收录 */
  state: 'ok' | 'no_resources' | 'not_found';
  /** 资源，按发布时间倒序 */
  releases: SubscriptionRelease[];
  /** 当前可获取的字幕组 */
  groups: SubscriptionGroupOption[];
  /** 当前可获取的分辨率 */
  resolutions: string[];
  /** 当前可获取的字幕类型 */
  subtitles: string[];
  /** 当前可获取的集数范围 */
  episodeRange: {
    /** 最小集数；没有可识别集数为 null */
    earliest: number | null;
    /** 最大集数 */
    latest: number | null;
  };
  /** 当前可获取的资源总数 */
  availableCount: number;
  /** 读取时间（毫秒时间戳） */
  fetchedAt: number;
}

/** 单条订阅立即检查的结果 */
export interface SubscriptionCheckView {
  /** 更新后的订阅 */
  item: SubscriptionItem;
  /** 本次新增的下载数 */
  added: number;
  /** 失败原因；成功为 null */
  error: string | null;
}
