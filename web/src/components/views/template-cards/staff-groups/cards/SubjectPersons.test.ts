/**
 * 制作人员投影断言
 *
 * 职责：断言制作人员载荷到名单分组参数的投影与透传。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import type { PersonSummary, ToolResultOf } from '@bgm/contract';

import type { StaffGroupsTemplateProps } from '../types';
import { SubjectPersons } from './SubjectPersons';

/** 制作人员条目 */
type StaffMember = PersonSummary & { eps?: string };

/** 拼一份制作人员载荷 */
function payloadOf(data: readonly StaffMember[]): ToolResultOf<'subject_persons'> {
  return {
    kind: 'subject_persons',
    subjectId: 1424,
    data: [...data],
    page: {
      total: data.length,
      limit: 20,
      offset: 0,
      returnedCount: data.length,
      nextOffset: null,
      hasMore: false,
      complete: true
    }
  };
}

/** 构造一条人员摘要 */
function memberOf(id: number, overrides: Partial<StaffMember> = {}): StaffMember {
  return {
    id,
    name: `人员 ${id}`,
    type: 1,
    typeLabel: '个人',
    relation: '导演',
    eps: '12',
    url: `https://bgm.tv/person/${id}`,
    ...overrides
  };
}

/** 取模板参数 */
function propsOf(data: readonly StaffMember[]): StaffGroupsTemplateProps {
  return (SubjectPersons({ data: payloadOf(data) }) as ReactElement<StaffGroupsTemplateProps>)
    .props;
}

describe('制作人员 → 名单分组参数', () => {
  it('投影五个字段，relation 缺失折成 null，eps 原样透传', () => {
    const missing = memberOf(2, { id: null, url: null });
    delete missing.relation;
    delete missing.eps;
    const props = propsOf([
      memberOf(1, { eps: '1-6', relation: '脚本' }),
      missing,
      memberOf(3, { relation: '', eps: '' })
    ]);
    expect(props.items).toStrictEqual([
      {
        id: 1,
        name: '人员 1',
        url: 'https://bgm.tv/person/1',
        eps: '1-6',
        group: '脚本'
      },
      {
        id: null,
        name: '人员 2',
        url: null,
        eps: undefined,
        group: null
      },
      {
        id: 3,
        name: '人员 3',
        url: 'https://bgm.tv/person/3',
        eps: '',
        group: ''
      }
    ]);
  });

  it('空数组原样透传，载荷原样交给页脚', () => {
    const emptyPayload = payloadOf([]);
    const emptyView = SubjectPersons({
      data: emptyPayload
    }) as ReactElement<StaffGroupsTemplateProps>;
    expect(emptyView.props.items).toStrictEqual([]);
    expect(emptyView.props.footer?.data).toBe(emptyPayload);

    const payload = payloadOf([memberOf(1)]);
    const view = SubjectPersons({ data: payload }) as ReactElement<StaffGroupsTemplateProps>;
    expect(view.props.footer?.data).toBe(payload);
  });
});
