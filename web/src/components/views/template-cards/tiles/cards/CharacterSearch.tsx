/**
 * 角色搜索
 *
 * 职责：把角色搜索结果映射成头像砖参数。
 * 边界：只拼副行与传参，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { ToolResultOf } from '@bgm/contract';

import { characterTypeText } from '../../../format';
import { TilesTemplate } from '../TilesTemplate';
import type { TileItem } from '../types';

/** 角色搜索视图 */
export function CharacterSearch({ data }: { data: ToolResultOf<'character_search'> }): ReactNode {
  const items: TileItem[] = data.data.map(character => ({
    id: character.id,
    name: character.name,
    image: character.image,
    url: character.url,
    meta:
      character.typeLabel !== null && character.typeLabel !== ''
        ? character.typeLabel
        : characterTypeText(character.type)
  }));
  return <TilesTemplate items={items} footer={{ data }} />;
}
