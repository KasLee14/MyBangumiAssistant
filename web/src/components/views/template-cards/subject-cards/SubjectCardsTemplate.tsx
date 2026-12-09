/**
 * 作品卡片模板
 *
 * 职责：渲染作品卡片墙与清单行，叠加评分与排名。
 * 边界：只消费作品条目，不判空、不切片。
 */
import type { ReactNode } from 'react';

import { scoreText } from '../../format';
import { ScoreBar, ScoreChip } from '../../parts/Badges';
import { Card, CardGrid } from '../../parts/Card';
import { Poster } from '../../parts/Poster';
import { SiteFooter } from '../../parts/SiteLink';
import type { SubjectCardItem, SubjectCardsTemplateProps } from './types';

/** 中文名与原名不同才显示 */
function cnOf(item: SubjectCardItem): string | null {
  const cn = item.nameCn;
  return cn !== null && cn !== undefined && cn !== '' && cn !== item.name ? cn : null;
}

/** 卡片排名角标：未上榜不显示 */
function CardRank({ value }: { value: number | null }): ReactNode {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return <span className="vCardRank">{`Rank ${value}`}</span>;
}

/** 清单行排名：未上榜不显示 */
function RowRank({ value }: { value: number | null }): ReactNode {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return <span className="vRowCardRank">{`Rank ${value}`}</span>;
}

/** 作品卡片墙 */
function cardBody(items: readonly SubjectCardItem[]): ReactNode {
  return (
    <CardGrid>
      {items.map((item, index) => {
        const score = scoreText(item.score);
        return (
          <Card
            key={`${item.id ?? 'x'}-${index}`}
            url={item.url}
            src={item.image}
            name={item.name}
            subline={cnOf(item)}
            nameLines={2}
            overlay={
              <>
                {score === null ? null : <span className="vCardBadge">{score}</span>}
                <CardRank value={item.rank} />
              </>
            }
          />
        );
      })}
    </CardGrid>
  );
}

/** 作品清单行 */
function rowBody(items: readonly SubjectCardItem[]): ReactNode {
  return (
    <ul className="vRowCards">
      {items.map((item, index) => {
        const cn = cnOf(item);
        return (
          <li className="vRowCard" key={`${item.id ?? 'x'}-${index}`}>
            <a
              className="vRowCardLink"
              href={item.url ?? undefined}
              target="_blank"
              rel="noreferrer"
            >
              <Poster src={item.image} name={item.name} shape="thumb" />
              <span className="vRowCardBody">
                <span className="vRowCardName">{item.name}</span>
                {cn === null ? null : <span className="vRowCardCn">{cn}</span>}
              </span>
              <span className="vRowCardScore">
                <ScoreChip value={item.score} />
                <ScoreBar value={item.score} />
                <RowRank value={item.rank} />
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** 作品卡片模板 */
export function SubjectCardsTemplate({
  items,
  layout,
  footer
}: SubjectCardsTemplateProps): ReactNode {
  if (items.length === 0) return null;
  return (
    <>
      {layout === 'cards' ? cardBody(items) : rowBody(items)}
      <SiteFooter footer={footer} />
    </>
  );
}
