/**
 * 视图卡片
 *
 * 职责：渲染卡片骨架与卡片网格，供作品卡片模板排版。
 * 边界：只排版封面、名称与副行，不判断字段缺失。
 */
import type { ReactNode } from 'react';

import { Poster } from '../../poster';

/** 卡片入参 */
export interface CardProps {
  /** 详情链接 */
  url?: string | null | undefined;
  /** 封面地址 */
  src?: string | null | undefined;
  /** 实体名称 */
  name: string;
  /** 副行文本 */
  subline?: string | null | undefined;
  /** 标题预留行数 */
  nameLines?: number | undefined;
  /** 封面叠层 */
  overlay?: ReactNode;
}

/** 卡片网格入参 */
export interface CardGridProps {
  /** 卡片项 */
  children: ReactNode;
}

/** 取非空副行 */
function sublineOf(value: string | null | undefined): string | null {
  return value === null || value === undefined || value === '' ? null : value;
}

/** 卡片：封面加名称与副行 */
export function Card({ url, src, name, subline, nameLines, overlay }: CardProps): ReactNode {
  const sub = sublineOf(subline);
  return (
    <li className="vCard">
      <a className="vCardLink" href={url ?? undefined} target="_blank" rel="noreferrer">
        <span className="vCardCover">
          <Poster src={src} name={name} />
          {overlay}
        </span>
        <span className="vCardBody">
          <span className="vCardName" data-lines={nameLines}>
            {name}
          </span>
          {sub === null ? null : <span className="vCardCn">{sub}</span>}
        </span>
      </a>
    </li>
  );
}

/** 卡片网格 */
export function CardGrid({ children }: CardGridProps): ReactNode {
  return <ul className="vGrid">{children}</ul>;
}
