/**
 * 作品搜索
 *
 * 职责：把作品搜索结果映射成作品卡片参数。
 * 边界：只选排布与传参，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { ToolResultOf } from '@bgm/contract';

import { SubjectCardsTemplate } from '../SubjectCardsTemplate';
import { subjectCardItems, subjectLayout } from './items';

/** 作品搜索视图 */
export function SubjectSearch({ data }: { data: ToolResultOf<'subject_search'> }): ReactNode {
  return (
    <SubjectCardsTemplate
      items={subjectCardItems(data.data)}
      layout={subjectLayout(data.data.length)}
      footer={{ data }}
    />
  );
}
