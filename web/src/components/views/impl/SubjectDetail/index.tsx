/**
 * 作品详情视图
 *
 * 职责：渲染主栏摘要评分标签与侧栏资料收藏构成。
 * 边界：只读详情载荷，缺字段整段省略。
 */
import type { ReactNode } from 'react';
import type { InfoboxItem, SubjectDetails, ToolResultOf } from '@bgm/contract';
import { countText, dateText, scoreText } from '../../format';
import { RankChip, TypeBadge } from '../../parts/Badges';
import { Chips } from '../../parts/Chips';
import { Bar, Kv, MetaRow, Section } from '../../parts/Meta';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 侧栏资料的行数上限 */
const INFOBOX_LIMIT = 10;

/** 标签片的显示上限 */
const TAG_LIMIT = 12;

/** 收藏五档的取值键与中文名 */
const COLLECT_KEYS = [
  ['wish', '想看'],
  ['collect', '看过'],
  ['doing', '在看'],
  ['onHold', '搁置'],
  ['dropped', '抛弃'],
] as const;

/** 资料值转成节点 */
function infoboxValue(value: InfoboxItem['value']): ReactNode {
  if (typeof value === 'string') return value;
  return value.map((pair, index) => (
    <span className="vIbPair" key={index}>
      {pair.k === undefined || pair.k === '' ? null : `${pair.k}：`}
      {pair.v}
    </span>
  ));
}

/** 资料前 N 行转成键值行 */
function infoboxRows(items: readonly InfoboxItem[], limit: number): (readonly [string, ReactNode])[] {
  return items.slice(0, limit).map(item => [item.key, infoboxValue(item.value)] as const);
}

/** 评分分布转条形，比例是该档人数占总和 */
function ratingBars(distribution: Record<string, number> | null | undefined): ReactNode {
  if (distribution === null || distribution === undefined) return null;
  const keys = Object.keys(distribution).sort((left, right) => Number(right) - Number(left));
  const total = keys.reduce((sum, key) => sum + (distribution[key] ?? 0), 0);
  if (total === 0) return null;
  return keys.map(key => (
    <Bar
      key={key}
      label={`${key} 分`}
      value={String(distribution[key] ?? 0)}
      ratio={(distribution[key] ?? 0) / total}
    />
  ));
}

/** 标签按人数降序 */
function tagNames(details: SubjectDetails): string[] {
  return [...(details.tagStats ?? [])]
    .sort((left, right) => (right.count ?? 0) - (left.count ?? 0))
    .map(entry => entry.name);
}

/** 收藏构成五档 */
function collectionStats(stats: SubjectDetails['collectionStats']): ReactNode {
  if (stats === null) return null;
  return (
    <div className="vStatGrid">
      {COLLECT_KEYS.map(([key, label]) => (
        <span className="vStat" key={key}><b>{countText(stats[key]) ?? '0'}</b><small>{label}</small></span>
      ))}
    </div>
  );
}

/** 作品详情视图 */
export function SubjectDetail({ data }: { data: ToolResultOf<'subject_details'> }): ReactNode {
  const item = data.data;
  const summary = item.summary ?? '';
  const infobox = item.infobox ?? [];
  const tags = tagNames(item);
  const score = scoreText(item.score);
  const episodes = item.totalEpisodes !== null && item.totalEpisodes > 0 ? `${item.totalEpisodes} 话` : null;
  const bars = ratingBars(item.ratingDistribution);
  const stats = collectionStats(item.collectionStats);
  return (
    <>
      <div className="vDetailPanel">
        <div className="vDetailColMain">
          <div className="vDetailHeaderRow">
            <span className="vDetailMedia"><Poster src={item.image} name={item.name} /></span>
            <div>
              <h3 className="vDetailName">{item.name}</h3>
              <div className="vDetailFacts">
                <TypeBadge type={item.type} label={item.typeLabel} />
                <MetaRow parts={[dateText(item.date), episodes]} />
              </div>
              {score === null ? null : (
                <div className="vDetailScoreBig">
                  {score}
                  <small>分</small>
                  <RankChip value={item.rank} />
                </div>
              )}
            </div>
          </div>
          <Section
            title="简介"
            note={item.summaryTruncated === true ? `已截断（原文 ${countText(item.summaryTotalChars) ?? '未知'} 字）` : null}
          >
            {summary === '' ? <p className="vProse">暂无简介</p> : <p className="vDetailSummary">{summary}</p>}
          </Section>
          {bars === null ? null : <Section title="评分分布"><div className="vBars">{bars}</div></Section>}
          {tags.length === 0 ? null : <Section title="标签"><Chips items={tags} limit={TAG_LIMIT} /></Section>}
        </div>
        <aside className="vDetailColSide">
          {infobox.length === 0 ? null : (
            <Section
              title="资料"
              note={item.infoboxTruncated === true || infobox.length > INFOBOX_LIMIT
                ? `共 ${infobox.length} 行，此处显示前 ${INFOBOX_LIMIT} 行`
                : null}
            >
              <Kv rows={infoboxRows(infobox, INFOBOX_LIMIT)} />
            </Section>
          )}
          {stats === null ? null : <Section title="收藏">{stats}</Section>}
        </aside>
      </div>
      <SiteLink data={data} />
    </>
  );
}
