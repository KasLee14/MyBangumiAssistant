/**
 * 条目列表视图
 *
 * 职责：渲染条目卡片墙与按数量分级的卡行列表。
 * 边界：只消费条目摘要，不判空、不拼分页。
 */
import type { ReactNode } from 'react';

import type { SubjectSummary, ToolResultOf } from '@bgm/contract';

import { scoreText } from '../../format';
import { ScoreBar, ScoreChip } from '../../parts/Badges';
import { Card, CardGrid } from '../../parts/Card';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 条目列表入参 */
export type SubjectListData =
  | ToolResultOf<'subject_search'>
  | ToolResultOf<'subject_browse'>
  | ToolResultOf<'subject_relations'>
  | ToolResultOf<'person_subjects'>;

/** 不超过这个数出卡片墙 */
const CARD_LIMIT = 4;

/** 中文名与原名不同才显示 */
function cnOf(item: SubjectSummary): string | null {
  const cn = item.nameCn;
  return cn !== null && cn !== '' && cn !== item.name ? cn : null;
}

/** 作品卡片排名角标：未上榜不显示 */
function CardRank({ value }: { value: number | null }): ReactNode {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return <span className="vCardRank">{`Rank ${value}`}</span>;
}

/** 作品卡片墙：评分与排名叠在封面 */
function subjectCards(items: readonly SubjectSummary[]): ReactNode {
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

/** 卡行排名：未上榜不显示 */
function RowRank({ value }: { value: number | null }): ReactNode {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return <span className="vRowCardRank">{`Rank ${value}`}</span>;
}

/** 搜索结果卡行：多量结果逐条成卡 */
function searchBody(items: readonly SubjectSummary[]): ReactNode {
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

/** 条目列表视图 */
export function SubjectList({ data }: { data: SubjectListData }): ReactNode {
  if (data.data.length === 0) return null;
  return (
    <>
      {data.data.length <= CARD_LIMIT ? subjectCards(data.data) : searchBody(data.data)}
      <SiteLink data={data} />
    </>
  );
}
