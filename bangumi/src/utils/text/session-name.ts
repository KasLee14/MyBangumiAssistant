/**
 * 会话展示名
 *
 * 位置：会话标题的纯字符串处理，被 Pi 侧标题注册（`agent/session/title.ts`）与
 * Web 侧会话列表（`web/session.ts`）共用——放在 utils/text 让两侧都只依赖叶子域。
 * 边界：不做 I/O、不持有状态；只做脱敏、控制字符清理与截断。
 */
import { credentialValues, redact } from './redact.js';

export const SESSION_TITLE_LIMIT = 20;

/** 展示前统一脱敏、移除控制字符，按 Unicode 字符截断。 */
export function sessionTitleText(text: string, limit = SESSION_TITLE_LIMIT): string {
  return [
    ...redact(text, credentialValues())
      // eslint-disable-next-line no-control-regex -- 清洗控制字符后再截断
      .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  ]
    .slice(0, limit)
    .join('');
}

export function sessionDisplayName(name: string | undefined, firstMessage: string): string {
  return (
    sessionTitleText(name ?? '') ||
    (firstMessage === '(no messages)' ? '' : sessionTitleText(firstMessage)) ||
    '新会话'
  );
}
