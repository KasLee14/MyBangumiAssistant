/**
 * qBittorrent 任务状态
 *
 * 职责：把 qB 状态名压成下载记录的五种状态。
 * 边界：只做归一，不发请求也不写记录。
 */
import type { DownloadRecordStatus } from '@bgm/contract';

import type { QbTorrentInfo } from './types.js';

/** 失败状态名 */
const FAILED_STATES = new Set(['error', 'missingFiles']);

/** 暂停或停止状态名 */
const PAUSED_STATES = new Set(['pausedDL', 'pausedUP', 'stoppedDL', 'stoppedUP']);

/** 完成后的做种状态名 */
const DONE_STATES = new Set(['uploading', 'stalledUP', 'forcedUP', 'queuedUP', 'checkingUP']);

/** 一条任务的状态与进度 */
export function progressOf(info: QbTorrentInfo): {
  status: DownloadRecordStatus;
  progress: number;
} {
  const progress = Math.max(0, Math.min(1, info.progress));
  if (progress >= 1) return { status: 'completed', progress: 1 };
  if (FAILED_STATES.has(info.state)) return { status: 'failed', progress };
  if (PAUSED_STATES.has(info.state)) return { status: 'paused', progress };
  if (DONE_STATES.has(info.state)) return { status: 'completed', progress };
  return { status: 'downloading', progress };
}
