/**
 * 草稿与载荷互转
 *
 * 职责：实现字段草稿与载荷之间的双向转换。
 * 边界：不判定载荷好坏，降级由各组件决定。
 */
import type { LabCard, LabDraft, LabField, LabFieldKind } from '../types/lab';

/** 草稿转载荷的结果 */
export type LabPayloadResult =
  | { readonly ok: true; readonly payload: unknown }
  | { readonly ok: false; readonly reason: string; readonly fieldErrors: Readonly<Record<string, string>> };

/** 原始 JSON 的解析结果 */
export type LabRawResult =
  | { readonly ok: true; readonly payload: unknown }
  | { readonly ok: false; readonly reason: string };

/** 例值转初始草稿 */
export function draftOf(card: LabCard): LabDraft {
  const values: Record<string, string> = {};
  const omitted: Record<string, boolean> = {};
  for (const field of card.fields) {
    values[field.key] = field.value;
    omitted[field.key] = false;
  }
  return { values, omitted };
}

/** 取草稿里的文本值 */
export function valueOf(draft: LabDraft, key: string): string {
  return draft.values[key] ?? '';
}

/** 字段是否被勾了缺省 */
export function isOmitted(draft: LabDraft, key: string): boolean {
  return draft.omitted[key] === true;
}

/** 改写一个字段的文本值 */
export function withValue(draft: LabDraft, key: string, value: string): LabDraft {
  return { ...draft, values: { ...draft.values, [key]: value } };
}

/** 改写一个字段的缺省勾选 */
export function withOmitted(draft: LabDraft, key: string, omitted: boolean): LabDraft {
  return { ...draft, omitted: { ...draft.omitted, [key]: omitted } };
}

/** 判断是否为普通对象 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 取错误的文案 */
function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/** 归一化控件形态，未知按文本 */
function kindOf(field: LabField): LabFieldKind {
  switch (field.kind) {
    case 'textarea':
    case 'number':
    case 'select':
    case 'json':
    case 'list':
      return field.kind;
    default:
      return 'text';
  }
}

/** 草稿转载荷，失败返回字段错误 */
export function payloadOf(card: LabCard, draft: LabDraft): LabPayloadResult {
  const record: Record<string, unknown> = {};
  const fieldErrors: Record<string, string> = {};

  for (const field of card.fields) {
    if (field.optional && isOmitted(draft, field.key)) continue;

    const text = valueOf(draft, field.key);
    switch (kindOf(field)) {
      case 'json':
      case 'list': {
        if (text.trim() === '') {
          if (field.required) fieldErrors[field.key] = '是必填的 JSON 字段，现在是空的。';
          break;
        }
        try {
          record[field.key] = JSON.parse(text);
        } catch (cause) {
          fieldErrors[field.key] = `的 JSON 解析失败：${messageOf(cause)}`;
        }
        break;
      }
      case 'number': {
        if (text.trim() === '') {
          if (field.required) fieldErrors[field.key] = '是必填的数字字段，现在是空的。';
          break;
        }
        const value = Number(text);
        if (!Number.isFinite(value)) {
          fieldErrors[field.key] = `不是有效数字：「${text}」。`;
          break;
        }
        record[field.key] = value;
        break;
      }
      case 'select': {
        if (text === 'true') {
          record[field.key] = true;
          break;
        }
        if (text === 'false') {
          record[field.key] = false;
          break;
        }
        if (text === '' && field.optional) break;
        record[field.key] = text;
        break;
      }
      default: {
        if (text === '' && field.optional) break;
        record[field.key] = text;
      }
    }
  }

  const failed = Object.keys(fieldErrors);
  if (failed.length > 0) {
    const key = failed[0] ?? '';
    return { ok: false, reason: `字段「${key}」${fieldErrors[key] ?? '无法组装。'}`, fieldErrors };
  }

  return { ok: true, payload: card.root === 'array' ? [record] : record };
}

/** 载荷值转控件文本 */
function textOfValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value, null, 2) ?? '';
}

/** 取出字段对应的对象 */
function recordOfPayload(payload: unknown): Record<string, unknown> | null {
  if (Array.isArray(payload)) {
    const first: unknown = payload[0];
    return isRecord(first) ? first : null;
  }
  return isRecord(payload) ? payload : null;
}

/** 载荷转草稿，用于回填表单 */
export function draftFromPayload(card: LabCard, payload: unknown): LabDraft {
  const record = recordOfPayload(payload);
  if (record === null) return draftOf(card);

  const values: Record<string, string> = {};
  const omitted: Record<string, boolean> = {};

  for (const field of card.fields) {
    const value = record[field.key];
    if (value === undefined || value === null) {
      values[field.key] = field.value;
      omitted[field.key] = field.optional;
      continue;
    }
    values[field.key] = textOfValue(value);
    omitted[field.key] = false;
  }
  return { values, omitted };
}

/** 原始 JSON 文本转载荷 */
export function parseRawJson(text: string): LabRawResult {
  if (text.trim() === '') {
    return { ok: false, reason: '还没有内容：填一个 JSON 对象或数组，或者点「重置为默认值」。' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (cause) {
    return { ok: false, reason: `JSON 解析失败：${messageOf(cause)}` };
  }

  if (Array.isArray(parsed)) return { ok: true, payload: parsed };
  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, reason: '载荷必须是对象或数组，现在是一个标量值。' };
  }
  return { ok: true, payload: parsed };
}

/** 载荷转可编辑 JSON 文本 */
export function prettyJson(value: unknown): string {
  return JSON.stringify(value, null, 2) ?? '';
}

/** 列表字段文本转数组，失败返回 null */
export function itemsOf(text: string): unknown[] | null {
  try {
    const parsed: unknown = JSON.parse(text === '' ? '[]' : text);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** 数组转写回字段的 JSON 文本 */
export function itemsText(items: readonly unknown[]): string {
  return JSON.stringify(items);
}
