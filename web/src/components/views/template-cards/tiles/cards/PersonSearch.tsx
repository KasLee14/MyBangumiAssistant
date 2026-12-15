/**
 * 人物搜索
 *
 * 职责：把人物搜索结果映射成头像砖参数。
 * 边界：只拼副行与传参，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { ToolResultOf } from '@bgm/contract';

import { careerText, personTypeText } from '../../../format';
import { TilesTemplate } from '../TilesTemplate';
import type { TileItem } from '../types';

/** 人物搜索视图 */
export function PersonSearch({ data }: { data: ToolResultOf<'person_search'> }): ReactNode {
  const items: TileItem[] = data.data.map(person => ({
    id: person.id,
    name: person.name,
    image: person.image,
    url: person.url,
    meta: careerText(person.career) ?? personTypeText(person.type)
  }));
  return <TilesTemplate items={items} footer={{ data }} />;
}
