/**
 * 参与作品
 *
 * 职责：把人物参与作品映射成作品卡片参数。
 * 边界：只选排布与传参，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { ToolResultOf } from '@bgm/contract';

import { SubjectCardsTemplate } from '../SubjectCardsTemplate';
import { subjectCardItems, subjectLayout } from './items';

/** 参与作品视图 */
export function PersonSubjects({ data }: { data: ToolResultOf<'person_subjects'> }): ReactNode {
  return (
    <SubjectCardsTemplate
      items={subjectCardItems(data.data)}
      layout={subjectLayout(data.data.length)}
      footer={{ data }}
    />
  );
}
