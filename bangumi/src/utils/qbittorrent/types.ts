/**
 * qBittorrent 类型
 *
 * 职责：连接配置、任务字段与添加下载的入参。
 * 边界：只放类型与默认值；请求在 client.ts。
 */

/** 宿主持有的下载设置 */
export interface DownloadSettings {
  /** Web UI 地址 */
  baseUrl: string;
  /** Web UI 用户名 */
  username: string;
  /** 下载根目录 */
  downloadRoot: string;
  /** 下载分类 */
  category: string;
  /** 是否定时检查 */
  autoCheckEnabled: boolean;
  /** 检查间隔（分钟） */
  checkIntervalMinutes: number;
  /** 启动时是否检查 */
  checkOnStartup: boolean;
}

/** 保存到磁盘的设置文件 */
export interface DownloadSettingsFile {
  /** 结构版本 */
  version: number;
  /** 设置正文 */
  settings: DownloadSettings;
}

/** 一条 qBittorrent 任务 */
export interface QbTorrentInfo {
  /** Torrent Info Hash，小写十六进制 */
  hash: string;
  /** 任务名 */
  name: string;
  /** qBittorrent 状态名 */
  state: string;
  /** 进度 0–1 */
  progress: number;
  /** 总字节数 */
  size: number;
  /** 已下载字节数 */
  downloaded: number;
  /** 剩余字节数 */
  amountLeft: number;
  /** 下载速度（字节/秒） */
  dlspeed: number;
  /** 保存目录 */
  savePath: string;
  /** 分类 */
  category: string;
  /** 添加时间（秒级时间戳） */
  addedOn: number;
}

/** 添加一条下载的入参 */
export interface AddTorrentInput {
  /** 种子文件正文；优先于 magnet */
  torrent?: Buffer;
  /** 磁力链接；种子不可用时使用 */
  magnet?: string;
  /** 保存目录 */
  savePath: string;
  /** 分类 */
  category: string;
}

/** 默认下载设置 */
export const DEFAULT_DOWNLOAD_SETTINGS: DownloadSettings = {
  baseUrl: 'http://127.0.0.1:8080',
  username: 'admin',
  downloadRoot: '',
  category: 'Bangumi',
  autoCheckEnabled: true,
  checkIntervalMinutes: 30,
  checkOnStartup: true
};

/** 检查间隔下限（分钟） */
export const MIN_CHECK_INTERVAL = 5;

/** 检查间隔上限（分钟） */
export const MAX_CHECK_INTERVAL = 1440;
