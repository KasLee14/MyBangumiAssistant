import type { IncomingMessage } from 'node:http';

import { AppError } from '../error/index.js';

/** 请求体上限；超限直接断开连接，不为超大请求分配内存。 */
export const MAX_BODY_BYTES = 64 * 1024;

/** 读取 JSON 请求体；空体按 `{}` 处理，超限与非 JSON 都抛 INVALID_INPUT。 */
export async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      // 不再继续读取剩余流，直接断开，避免为超大请求体分配内存。
      req.destroy();
      throw new AppError('INVALID_INPUT', '请求体过大。');
    }
    chunks.push(buffer);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new AppError('INVALID_INPUT', '请求体必须是 JSON。');
  }
}

/** 取一个 JSON 对象；数组与标量都拒绝。 */
export function objectValue(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new AppError('INVALID_INPUT', `${label}必须是 JSON 对象。`);
  return value as Record<string, unknown>;
}

/** 取一段有长度上限的文本；`allowEmpty` 只放开空白串，长度上限始终生效。 */
export function textValue(value: unknown, label: string, max: number, allowEmpty = false): string {
  if (typeof value !== 'string' || value.length > max || (!allowEmpty && !value.trim())) {
    throw new AppError(
      'INVALID_INPUT',
      `${label}必须是${allowEmpty ? '' : '非空且'}不超过 ${max} 字的文本。`
    );
  }
  return value;
}

/** 取一个布尔值；字符串 "true"/"false" 不隐式转换。 */
export function booleanValue(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') throw new AppError('INVALID_INPUT', `${label}必须是布尔值。`);
  return value;
}

/** 取一个有限整数；上下界同时生效。 */
export function integerValue(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new AppError('INVALID_INPUT', `${label}必须是 ${min}–${max} 之间的整数。`);
  }
  return value;
}

/** 取一个字符串数组；每一项都按 `max` 限长，非数组直接拒绝。 */
export function textList(value: unknown, label: string, max: number): string[] {
  if (!Array.isArray(value)) throw new AppError('INVALID_INPUT', `${label}必须是数组。`);
  return value.map(item => textValue(item, label, max));
}
