/**
 * 制作人员
 *
 * 职责：把 Staff 名单映射成按职位分组的名单条目。
 * 边界：只拼分组键与集数，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { ToolResultOf } from '@bgm/contract';

import { StaffGroupsTemplate } from '../StaffGroupsTemplate';
import type { StaffGroupItem } from '../types';

/** 制作人员视图 */
export function SubjectPersons({ data }: { data: ToolResultOf<'subject_persons'> }): ReactNode {
  const items: StaffGroupItem[] = data.data.map(person => ({
    id: person.id,
    name: person.name,
    url: person.url,
    eps: person.eps,
    group: person.relation ?? null
  }));
  return <StaffGroupsTemplate items={items} footer={{ data }} />;
}
