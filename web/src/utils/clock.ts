/**
 * 消息时钟文案
 *
 * 职责：把时刻格式化成当日或跨日的时钟文字。
 * 边界：不判断时区，按本地时间格式化。
 */

/** 补零到两位 */
function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 格式化时刻：当日 HH:mm，跨日带日期 */
export function formatClock(ms: number, now = Date.now()): string {
  if (ms <= 0) return '';
  const at = new Date(ms);
  const clock = `${pad2(at.getHours())}:${pad2(at.getMinutes())}`;
  const today = new Date(now);
  const sameDay =
    at.getFullYear() === today.getFullYear() &&
    at.getMonth() === today.getMonth() &&
    at.getDate() === today.getDate();
  if (sameDay) return clock;
  const date = `${at.getMonth() + 1}月${at.getDate()}日`;
  return at.getFullYear() === today.getFullYear()
    ? `${date} ${clock}`
    : `${at.getFullYear()}年${date} ${clock}`;
}
