import { AppError } from '../../../../support/errors.js';
import { obj, positive, type ObjectValue } from '../../../contract/value.js';

/**
 * 上游分页契约
 *
 * 职责：核对一次分页响应的数量、范围与总数自洽；把上游数组页压成宿主固定分页形状。
 * 边界：只判断「这一页是否可信」，不决定要不要继续读下一页，也不缓存任何状态。
 */

export function page(value: unknown, limit: number, offset: number): ObjectValue & { data: unknown[]; total: number } {
  const item = obj(value);
  if (!Array.isArray(item.data) || typeof item.total !== 'number' || !Number.isSafeInteger(item.total) || item.total < 0 || item.data.length > limit || item.data.length > Math.max(0, item.total - offset)
    || item.limit !== undefined && item.limit !== limit || item.offset !== undefined && item.offset !== offset) throw new AppError('INVALID_RESPONSE', '分页结果数量或范围不一致。');
  const expected = Math.min(limit, Math.max(0, item.total - offset));
  if (item.data.length !== expected) throw new AppError('INCOMPLETE_DATA', '分页缺少记录，不能认定结果完整。');
  return { ...item, data: item.data, total: item.total, limit, offset };
}

export function relationPage(value: unknown, limit: number, offset: number): ObjectValue {
  if (!Array.isArray(value)) throw new AppError('INVALID_RESPONSE', '关联资料必须是数组。');
  for (const item of value) positive(obj(item).id);
  const data = value.slice(offset, offset + limit); const nextOffset = offset + data.length < value.length ? offset + data.length : null;
  return { data, total: value.length, limit, offset, nextOffset, complete: offset === 0 && data.length === value.length };
}
