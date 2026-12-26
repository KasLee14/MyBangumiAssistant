/**
 * 参数分层规则测试
 *
 * 职责：验证接口字段摘要、可选值写回和默认值。
 * 边界：只使用本地字段结构，不调用宿主。
 */
import type { ParamType } from '@noir/test-workbench';
import {
  defaultValue,
  fieldCaption,
  fieldSummary,
  objectFields,
  structured,
  updateField
} from '@noir/test-workbench';
import { describe, expect, it } from 'vitest';

import { PARAM_LABELS } from '../constants/paramLabels';

describe('参数分层', () => {
  const item: ParamType = {
    kind: 'object',
    fields: [
      { name: 'total', required: true, type: { kind: 'number' } },
      { name: 'hasMore', required: false, type: { kind: 'boolean' } }
    ]
  };
  it('统计接口中可编辑的字段，新条目仅创建必填键', () => {
    const list: ParamType = { kind: 'array', item };
    expect(defaultValue(item)).toEqual({ total: 0 });
    expect(fieldSummary(item, { total: 0 })).toBe('2 个字段');
    expect(fieldSummary(list, [{}, {}])).toBe('2 项');
    expect(fieldSummary(list, [])).toBe('0 项');
    expect(structured(item)).toBe(true);
    expect(structured({ kind: 'string' })).toBe(false);
  });
  it('可选值只在取消传入时移除，不改动原样本', () => {
    const sample = Object.freeze({ total: 0, hasMore: false });
    const removed = updateField(sample, 'hasMore', undefined);
    expect(removed).toEqual({ total: 0 });
    expect(updateField(removed, 'hasMore', false)).toEqual(sample);
    expect(updateField(sample, 'total', null)).toEqual({ total: null, hasMore: false });
  });
  it('元组保持顺序，判别联合不重复展示类别', () => {
    const tuple: ParamType = { kind: 'json', tuple: [{ kind: 'number' }, { kind: 'string' }] };
    expect(defaultValue(tuple)).toEqual([0, '']);
    expect(fieldSummary(tuple, [])).toBe('2 项');
    const union: ParamType = {
      kind: 'json',
      variants: [
        {
          kind: 'object',
          fields: [
            { name: 'kind', type: { kind: 'enum', values: ['book'] }, required: true },
            { name: 'nameCn', type: { kind: 'string' }, required: true }
          ]
        }
      ]
    };
    expect(objectFields(union, defaultValue(union))?.map(f => f.name)).toEqual(['nameCn']);
    expect(fieldSummary(union, { kind: 'book' })).toBe('2 个字段');
  });
  it('说明缺失时不重复英文键名', () => {
    const field = { name: 'customKey', type: item, required: true };
    expect(fieldCaption(field)).toBe('');
    expect(fieldCaption({ ...field, name: 'page' }, PARAM_LABELS)).toBe('分页');
    expect(fieldCaption({ ...field, description: '显示名称' })).toBe('显示名称');
  });
});
