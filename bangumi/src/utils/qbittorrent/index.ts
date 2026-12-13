/**
 * qBittorrent 域出口
 *
 * 职责：交付客户端、设置、目录与任务状态。
 * 边界：不持有订阅与下载记录；编排在 downloads 域。
 */
export { QbClient } from './client.js';
export { folderNameFor, isInsideRoot, prepareSavePath, sanitizeFolderName } from './downloads.js';
export {
  hasQbPassword,
  normalizeBaseUrl,
  readDownloadSettings,
  readQbPassword,
  settingsFromPayload,
  writeDownloadSettings,
  writeQbPassword
} from './settings.js';
export { progressOf } from './torrents.js';
export {
  DEFAULT_DOWNLOAD_SETTINGS,
  MAX_CHECK_INTERVAL,
  MIN_CHECK_INTERVAL,
  type AddTorrentInput,
  type DownloadSettings,
  type QbTorrentInfo
} from './types.js';
