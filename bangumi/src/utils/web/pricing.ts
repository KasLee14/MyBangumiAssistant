/**
 * DeepSeek 人民币估算
 *
 * 职责：按响应时间对应的北京时间工作日时段估算费用。
 * 边界：不含节假日和账户折扣，未知提供方不换算。
 */
import type { AssistantMessage } from '@earendil-works/pi-ai';

/** 价目表 https://api-docs.deepseek.com/zh-cn/quick_start/pricing/ */
export function estimateCny(message: AssistantMessage): number | undefined {
  if (message.provider !== 'deepseek' || !Number.isFinite(message.timestamp)) return undefined;
  const flash = message.model === 'deepseek-flash' || message.model === 'deepseek-v4-flash';
  if (!flash && message.model !== 'deepseek-v4-pro') return undefined;
  const time = new Date(message.timestamp + 8 * 3600000);
  const day = time.getUTCDay();
  const hour = time.getUTCHours();
  const peak = day >= 1 && day <= 5 && ((hour >= 9 && hour < 12) || (hour >= 14 && hour < 18));
  const { input, cacheRead, cacheWrite, output } = message.usage;
  // 单价用分表示，避免分项相加时的小数误差。
  const price = flash
    ? (input + cacheWrite) * 100 + cacheRead * 2 + output * 400
    : (input + cacheWrite) * 450 + cacheRead * 15 + output * 1350;
  return Number.isFinite(price) ? (price * (peak ? 2 : 1)) / 100000000 : undefined;
}
