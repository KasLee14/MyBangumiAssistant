/**
 * 视图头像砖
 *
 * 职责：渲染竖版头像加名称与副行的砖块与网格。
 * 边界：只排版封面与两行文本，不判断字段缺失。
 */
import type { ReactNode } from 'react';

import { Poster } from '../../poster';

/** 砖块入参 */
export interface TileProps {
  /** 详情链接 */
  url?: string | null | undefined;
  /** 封面地址 */
  src?: string | null | undefined;
  /** 实体名称 */
  name: string;
  /** 副行文本 */
  meta?: string | null | undefined;
}

/** 砖块网格入参 */
export interface TileGridProps {
  /** 砖块项 */
  children: ReactNode;
}

/** 取非空副行 */
function metaOf(value: string | null | undefined): string | null {
  return value === null || value === undefined || value === '' ? null : value;
}

/** 头像砖：竖版封面加名称与副行 */
export function Tile({ url, src, name, meta }: TileProps): ReactNode {
  const sub = metaOf(meta);
  return (
    <li className="vTile">
      <a className="vTileLink" href={url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={src} name={name} shape="portrait" align="top" />
        <span className="vTileName">{name}</span>
        {sub === null ? null : <span className="vTileMeta">{sub}</span>}
      </a>
    </li>
  );
}

/** 头像砖网格 */
export function TileGrid({ children }: TileGridProps): ReactNode {
  return <ul className="vTileGrid">{children}</ul>;
}
