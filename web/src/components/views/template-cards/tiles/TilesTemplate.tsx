/**
 * 头像砖模板
 *
 * 职责：渲染竖版头像砖网格与底部外链。
 * 边界：只消费砖条目，不判空、不切片。
 */
import type { ReactNode } from 'react';

import { SiteFooter } from '../../parts/SiteLink';
import { Tile, TileGrid } from '../../parts/Tile';
import type { TilesTemplateProps } from './types';

/** 头像砖模板 */
export function TilesTemplate({ items, footer }: TilesTemplateProps): ReactNode {
  if (items.length === 0) return null;
  return (
    <>
      <TileGrid>
        {items.map((item, index) => (
          <Tile
            key={`${item.id ?? 'x'}-${index}`}
            url={item.url}
            src={item.image}
            name={item.name}
            meta={item.meta}
          />
        ))}
      </TileGrid>
      <SiteFooter footer={footer} />
    </>
  );
}
