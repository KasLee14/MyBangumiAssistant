/**
 * 下载状态投影
 *
 * 职责：把记录与订阅规则压成订阅卡片上的一行文案。
 * 边界：只读入参，不发请求。
 */
import type {
  DownloadRecord,
  DownloadRecordStatus,
  SubscriptionDownloadConfig
} from '../../../types/protocol';

/** 状态中文名 */
export function downloadStatusLabel(status: DownloadRecordStatus): string {
  if (status === 'submitted') return '已提交';
  if (status === 'downloading') return '下载中';
  if (status === 'completed') return '已完成';
  if (status === 'paused') return '已暂停';
  return '添加失败';
}

/** 按失败阶段区分的状态名 */
export function recordStatusLabel(record: DownloadRecord): string {
  if (record.status === 'failed' && record.failureStage === 'task') return '下载出错';
  return downloadStatusLabel(record.status);
}

/** 进度百分比文案 */
export function formatPercent(progress: number): string {
  return `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;
}

/** 字幕类型中文名 */
function subtitleLabel(value: string | null): string {
  if (value === null) return '不限字幕';
  if (value === 'EXTERNAL') return '外挂字幕';
  if (value === 'INTERNAL') return '内封字幕';
  if (value === 'EMBEDDED') return '内嵌字幕';
  if (value === 'NONE') return '无字幕';
  return value;
}

/** 下载规则摘要 */
export function ruleSummary(config: SubscriptionDownloadConfig): string {
  const parts = [
    config.groupName ?? '不限字幕组',
    config.resolution ?? '不限分辨率',
    subtitleLabel(config.subtitle),
    config.scope === 'future'
      ? '仅新集'
      : config.scope === 'latest'
        ? '最新一集起'
        : `第 ${config.startEpisode ?? 1} 集起`
  ];
  return parts.join(' · ');
}

/** 取订阅最近一条值得展示的记录 */
export function latestRecordFor(
  records: readonly DownloadRecord[],
  bgmId: number
): DownloadRecord | null {
  const mine = records.filter(record => record.bgmId === bgmId);
  return (
    mine.find(record => record.status === 'downloading') ??
    mine.find(record => record.status === 'submitted') ??
    mine.find(record => record.status === 'paused') ??
    mine.find(record => record.status === 'failed') ??
    mine[0] ??
    null
  );
}
