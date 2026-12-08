/**
 * 视图卡片
 *
 * 职责：渲染卡片骨架与卡片网格，供条目、人物与角色列表共用。
 * 边界：只排版封面、名称、副行与事实插槽，不判断字段缺失。
 */
import type { ReactNode } from 'react';

import { Poster, type PosterShape } from './Poster';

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
  /** 事实行内容 */
  facts?: ReactNode;
  /** 补充信息行 */
  meta?: ReactNode;
  /** 封面形状 */
  shape?: PosterShape | undefined;
  /** 立绘不裁切 */
  fit?: 'contain' | undefined;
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

/** 卡片：封面加名称、副行、事实行与补充信息 */
export function Card({
  url,
  src,
  name,
  subline,
  nameLines,
  overlay,
  facts,
  meta,
  shape,
  fit
}: CardProps): ReactNode {
  const sub = sublineOf(subline);
  return (
    <li className="vCard">
      <a className="vCardLink" href={url ?? undefined} target="_blank" rel="noreferrer">
        <span className="vCardCover">
          <Poster src={src} name={name} shape={shape} fit={fit} />
          {overlay}
        </span>
        <span className="vCardBody">
          <span className="vCardName" data-lines={nameLines}>
            {name}
          </span>
          {sub === null ? null : <span className="vCardCn">{sub}</span>}
          {facts === undefined || facts === null ? null : (
            <span className="vCardFacts">{facts}</span>
          )}
          {meta === undefined || meta === null ? null : <span className="vCardMeta">{meta}</span>}
        </span>
      </a>
    </li>
  );
}

/** 卡片网格 */
export function CardGrid({ children }: CardGridProps): ReactNode {
  return <ul className="vGrid">{children}</ul>;
}
