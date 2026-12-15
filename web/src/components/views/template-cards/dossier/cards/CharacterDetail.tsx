/**
 * 角色详情
 *
 * 职责：把角色详情载荷映射成档案参数。
 * 边界：只拼事实与资料行，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { ToolResultOf } from '@bgm/contract';

import { characterTypeText, countText, genderText } from '../../../format';
import { DossierTemplate } from '../DossierTemplate';
import { birthText, profileRows, summaryNote } from './shared';

/** 角色详情视图 */
export function CharacterDetail({ data }: { data: ToolResultOf<'character_details'> }): ReactNode {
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
      facts={{ lead: item.typeLabel ?? characterTypeText(item.type), kind: null }}
      rows={rows}
      summary={summary === '' ? null : { text: summary, note: summaryNote(item) }}
      footer={{ data }}
    />
  );
}
