/**
 * 分类浏览
 *
 * 职责：把分类浏览结果映射成作品卡片参数。
 * 边界：只选排布与传参，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { ToolResultOf } from '@bgm/contract';

import { SubjectCardsTemplate } from '../SubjectCardsTemplate';
import { subjectCardItems, subjectLayout } from './items';

/** 分类浏览视图 */
export function SubjectBrowse({ data }: { data: ToolResultOf<'subject_browse'> }): ReactNode {
  return (
    <SubjectCardsTemplate
      items={subjectCardItems(data.data)}
      layout={subjectLayout(data.data.length)}
      footer={{ data }}
    />
  );
}
