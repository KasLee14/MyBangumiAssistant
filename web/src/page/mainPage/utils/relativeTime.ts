/**
 * 相对时间与分档
 *
 * 职责：生成相对时间文案与侧栏时间分组。
 * 边界：不改会话数据，只做展示映射。
 */

/** 一档相对时间 */
interface TimeBucket {
  /** 本档上界，毫秒 */
  limit: number;
  /** 计数单位，毫秒 */
  unit: number;
  /** 单位词 */
  word: string;
}

/** 一分钟 */
const MINUTE = 60_000;
/** 一小时 */
const HOUR = 60 * MINUTE;
/** 一天 */
const DAY = 24 * HOUR;

/** 时间分档表 */
const BUCKETS: readonly TimeBucket[] = [
  { limit: MINUTE, unit: 0, word: '刚刚' },
  { limit: HOUR, unit: MINUTE, word: '分钟' },
  { limit: DAY, unit: HOUR, word: '小时' },
  { limit: 30 * DAY, unit: DAY, word: '天' },
  { limit: 365 * DAY, unit: 30 * DAY, word: '个月' },
  { limit: Infinity, unit: 365 * DAY, word: '年' },
];

/** 相对时间文案 */
export function relativeTimeLabel(modified: string, now: number): string {
  const at = Date.parse(modified);
  if (Number.isNaN(at)) return '';
  const diff = Math.max(0, now - at);
  const bucket = BUCKETS.find(candidate => diff < candidate.limit)!;
  return bucket.unit === 0 ? bucket.word : `${Math.floor(diff / bucket.unit)}${bucket.word}`;
}

/** 日历日零点 */
function startOfDay(ms: number): number {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** 日历日偏移 */
function dayOffset(zero: number, days: number): number {
  const date = new Date(zero);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

/** 侧栏时间分组 */
export function sessionDayGroup(modified: string, now: number): string {
  const at = Date.parse(modified);
  if (Number.isNaN(at)) return '更早';
  const today = startOfDay(now);
  if (at >= today) return '今天';
  if (at >= dayOffset(today, -1)) return '昨天';
  if (at >= dayOffset(today, -6)) return '7 天内';
  return '更早';
}

/** 分组顺序表 */
export const SESSION_GROUP_ORDER = ['置顶', '今天', '昨天', '7 天内', '更早'] as const;
