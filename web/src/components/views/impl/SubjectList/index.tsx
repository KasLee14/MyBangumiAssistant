/**
 * 条目列表视图
 *
 * 职责：渲染条目封面墙、榜单表、关系分组与参与作品。
 * 边界：只消费条目摘要，不判空、不拼分页。
 */
import type { ReactNode } from 'react';
import type { SubjectSummary, ToolResultOf } from '@bgm/contract';
import { countText, dateText, scoreText } from '../../format';
import { RankChip, ScoreBar, ScoreChip, TypeBadge, TypeText } from '../../parts/Badges';
import { Group } from '../../parts/Meta';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 条目列表入参 */
export type SubjectListData =
  | ToolResultOf<'subject_search'>
  | ToolResultOf<'subject_browse'>
  | ToolResultOf<'subject_relations'>
  | ToolResultOf<'person_subjects'>;

/** 少量结果走封面墙的阈值 */
const WALL_LIMIT = 4;

/** 分组封面墙的列数 */
const WALL_COLS = 6;

/** 中文名与原名不同才显示 */
function cnOf(item: SubjectSummary): string | null {
  const cn = item.nameCn;
  return cn !== null && cn !== '' && cn !== item.name ? cn : null;
}

/** 名次文本，未上榜给破折号 */
function rankText(value: number | null): string {
  return value !== null && value > 0 ? `#${value}` : '—';
}

/** 按字段分桶，保持出现顺序 */
function bucketsOf<T>(
  items: readonly T[],
  keyOf: (item: T) => string | null | undefined,
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const raw = keyOf(item);
    const key = raw !== null && raw !== undefined && raw !== '' ? raw : '其他';
    const list = map.get(key);
    if (list === undefined) map.set(key, [item]);
    else list.push(item);
  }
  return map;
}

/** 封面墙卡片 */
function SubjectCard({ item }: { item: SubjectSummary }): ReactNode {
  const cn = cnOf(item);
  return (
    <li className="vCard">
      <a className="vCardLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={item.image} name={item.name} />
        <span className="vCardBody">
          <span className="vCardName">{item.name}</span>
          {cn === null ? null : <span className="vCardCn">{cn}</span>}
          <span className="vCardFacts">
            <TypeBadge type={item.type} label={item.typeLabel} />
            <ScoreChip value={item.score} />
            <RankChip value={item.rank} />
          </span>
        </span>
      </a>
    </li>
  );
}

/** 分组封面墙卡片 */
function SubjectMiniCard({ item }: { item: SubjectSummary }): ReactNode {
  return (
    <li className="vCard vCardMini">
      <a className="vCardLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={item.image} name={item.name} />
        <span className="vCardBody">
          <span className="vCardName">{item.name}</span>
          <span className="vCardFacts"><TypeBadge type={item.type} label={item.typeLabel} /></span>
        </span>
      </a>
    </li>
  );
}

/** 四列封面墙 */
function subjectWall(items: readonly SubjectSummary[]): ReactNode {
  return (
    <ul className="vGrid" data-cols="4">
      {items.map((item, index) => <SubjectCard key={`${item.id ?? 'x'}-${index}`} item={item} />)}
    </ul>
  );
}

/** 分组六列封面墙 */
function subjectGroupWall(items: readonly SubjectSummary[]): ReactNode {
  return (
    <ul className="vGrid" data-cols={WALL_COLS}>
      {items.map((item, index) => <SubjectMiniCard key={`${item.id ?? 'x'}-${index}`} item={item} />)}
    </ul>
  );
}

/** 作品单元格 */
function SubjectCell({ item }: { item: SubjectSummary }): ReactNode {
  const cn = cnOf(item);
  return (
    <span className="vCellTitle">
      <Poster src={item.image} name={item.name} shape="thumb" />
      <a className="vCellLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <span className="vCellName">{item.name}</span>
        {cn === null ? null : <span className="vCellCn">{cn}</span>}
      </a>
    </span>
  );
}

/** 评分单元格 */
function ScoreCell({ value }: { value: number | null }): ReactNode {
  return (
    <span className="vScoreCell">
      <ScoreBar value={value} />
      <b>{scoreText(value) ?? '—'}</b>
    </span>
  );
}

/** 搜索结果：少量封面墙，多量比较表 */
function searchBody(items: readonly SubjectSummary[]): ReactNode {
  if (items.length <= WALL_LIMIT) return subjectWall(items);
  return (
    <div className="vTableShell">
      <table className="vTable">
        <thead>
          <tr>
            <th>作品</th>
            <th>类型</th>
            <th>日期</th>
            <th>评分</th>
            <th data-align="right">排名</th>
            <th data-align="right">评分人数</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr key={`${item.id ?? 'x'}-${index}`}>
              <td><SubjectCell item={item} /></td>
              <td><TypeText type={item.type} label={item.typeLabel} /></td>
              <td>{dateText(item.date) ?? '—'}</td>
              <td><ScoreCell value={item.score} /></td>
              <td data-align="right">{rankText(item.rank)}</td>
              <td data-align="right">{countText(item.ratingCount) ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 榜单表：名次 / 作品 / 评分条 / 人数 */
function browseTable(items: readonly SubjectSummary[]): ReactNode {
  return (
    <div className="vTableShell">
      <table className="vTable">
        <thead>
          <tr>
            <th>#</th>
            <th>作品</th>
            <th>评分</th>
            <th data-align="right">评分人数</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr key={`${item.id ?? 'x'}-${index}`}>
              <td>{rankText(item.rank)}</td>
              <td><SubjectCell item={item} /></td>
              <td><ScoreCell value={item.score} /></td>
              <td data-align="right">{countText(item.ratingCount) ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 关系分组横滑 */
function relationGroups(items: readonly SubjectSummary[]): ReactNode {
  return [...bucketsOf(items, item => item.relation)].map(([key, list]) => (
    <Group key={key} title={key} count={`${list.length} 部`}>
      <ul className="vGalTrack">
        {list.map((item, index) => (
          <li className="vGalCard" key={`${item.id ?? 'x'}-${index}`}>
            <a className="vGalLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
              <Poster src={item.image} name={item.name} />
              <span className="vGalName">{item.name}</span>
            </a>
          </li>
        ))}
      </ul>
    </Group>
  ));
}

/** 参与作品：按职位分组封面墙 */
function staffGroups(items: readonly SubjectSummary[]): ReactNode {
  return [...bucketsOf(items, item => item.staff)].map(([key, list]) => (
    <Group key={key} title={key} count={`${list.length} 部`}>
      {subjectGroupWall(list)}
    </Group>
  ));
}

/** 条目列表视图 */
export function SubjectList({ data }: { data: SubjectListData }): ReactNode {
  if (data.data.length === 0) return null;
  return (
    <>
      {data.kind === 'subject_search' ? searchBody(data.data) : null}
      {data.kind === 'subject_browse' ? browseTable(data.data) : null}
      {data.kind === 'subject_relations' ? relationGroups(data.data) : null}
      {data.kind === 'person_subjects' ? staffGroups(data.data) : null}
      <SiteLink data={data} />
    </>
  );
}
