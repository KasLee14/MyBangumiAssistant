/**
 * 社区工具 schema 原语
 *
 * 职责：提供社区工具共享的字段构造器与引用格式常量。
 * 边界：只描述字段形状，不登记工具。
 */

import type { JsonSchema } from '../../../../support/tool-schema.js';

export const COMMUNITY_MAX_RESULT_CHARS = 20_000;
export const COMMUNITY_CONTENT_REF_PATTERN = '^ct_[A-Za-z0-9_-]{32}$';
export const COMMUNITY_SNAPSHOT_REF_PATTERN = '^pg_[A-Za-z0-9_-]{32}$';

export const integer = (minimum = 0, maximum = Number.MAX_SAFE_INTEGER, extra: JsonSchema = {}): JsonSchema => ({
  type: 'integer', minimum, maximum, ...extra,
});
export const string = (maxLength: number, extra: JsonSchema = {}): JsonSchema => ({ type: 'string', maxLength, ...extra });
export const closed = (properties: Record<string, JsonSchema>, required = Object.keys(properties)): JsonSchema => ({
  type: 'object', properties, required, additionalProperties: false,
});
export const ref = (pattern: string): JsonSchema => string(35, { minLength: 35, pattern });
export const included = (values: readonly string[], defaults = false): JsonSchema => ({
  type: 'array', maxItems: 1, uniqueItems: true, items: { type: 'string', enum: values },
  ...(defaults ? { default: [] } : {}),
});
export const pagination = (limit = 10): Record<string, JsonSchema> => ({
  limit: integer(1, 20, { default: limit }), offset: integer(0, Number.MAX_SAFE_INTEGER, { default: 0 }),
});
