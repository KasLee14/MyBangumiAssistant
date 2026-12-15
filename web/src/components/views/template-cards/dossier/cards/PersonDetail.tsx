/**
 * 人物详情
 *
 * 职责：把人物详情载荷映射成档案参数。
 * 边界：只拼事实与资料行，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { ToolResultOf } from '@bgm/contract';

import { careerText, countText, genderText, personTypeText } from '../../../format';
import { DossierTemplate } from '../DossierTemplate';
import { birthText, profileRows, summaryNote } from './shared';

/** 人物详情视图 */
export function PersonDetail({ data }: { data: ToolResultOf<'person_details'> }): ReactNode {
  const item = data.data;
  const summary = item.summary ?? '';
  const rows = profileRows(item, [
    ['性别', genderText(item.bio.gender)],
    ['生日', birthText(item.bio)]
  ]);
  return (
    <DossierTemplate
      name={item.name}
      image={item.image}
      url={item.url}
      collects={item.stats === null ? null : `${countText(item.stats.collects) ?? '0'} 人收藏`}
      facts={{ lead: careerText(item.career), kind: personTypeText(item.type) }}
      rows={rows}
      summary={summary === '' ? null : { text: summary, note: summaryNote(item) }}
      footer={{ data }}
    />
  );
}
