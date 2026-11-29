import { AppError } from '../../../support/errors.js';

/**
 * 响应值形状助手
 *
 * 职责：把「上游返回必须是对象 / 必须是正整数 ID / 去掉 undefined 字段」这三件重复判断收敛到一处。
 * 边界：只做形状判断并按固定中文消息报错；不解释业务字段，也不接受伪造的默认值。
 */
export type ObjectValue = Record<string, unknown>;

export function obj(value: unknown, label = 'Bangumi响应'): ObjectValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new AppError('INVALID_RESPONSE', `${label}必须是对象。`);
  return value as ObjectValue;
}

export function positive(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) throw new AppError('INVALID_RESPONSE', 'Bangumi响应缺少有效ID。');
  return value;
}

export function compact(input: ObjectValue): ObjectValue {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}
