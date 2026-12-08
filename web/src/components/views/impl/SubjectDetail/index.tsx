/**
 * 作品详情视图
 *
 * 职责：渲染主栏摘要评分与侧栏固定资料、收藏构成。
 * 边界：只读详情载荷，缺字段整行省略。
 */
import type { CSSProperties, ReactNode } from 'react';

import type { InfoboxItem, SubjectDetails, ToolResultOf } from '@bgm/contract';

import { countText, dateText, scoreText } from '../../format';
import { RankTag, Stars, TypeTag } from '../../parts/Badges';
import { Bar, Kv, MetaRow, Section } from '../../parts/Meta';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';
import { TextLink } from '../../parts/TextLink';

/** 侧栏资料的固定键，按此顺序展示 */
const SPEC_KEYS = ['中文名', '话数', '放送开始', '原作', '导演', '动画制作', '官方网站'] as const;

/** 评分分布里最长一条占轨道的比例 */
const BAR_FULL = 0.8;

/** 收藏五档的取值键与中文名 */
const COLLECT_KEYS = [
  ['wish', '想看'],
  ['collect', '看过'],
  ['doing', '在看'],
  ['onHold', '搁置'],
  ['dropped', '抛弃']
] as const;

/** 资料值转成节点 */
function infoboxValue(value: InfoboxItem['value']): ReactNode {
  if (typeof value === 'string') return value === '' ? null : <TextLink text={value} />;
  if (value.length === 0) return null;
  return value.map((pair, index) => (
    <span className="vIbPair" key={index}>
      {pair.k === undefined || pair.k === '' ? null : `${pair.k}：`}
      {pair.v === '' ? null : <TextLink text={pair.v} />}
    </span>
  ));
}

/** 按资料键取值，取不到返回 null */
function infoboxOf(items: readonly InfoboxItem[], key: string): ReactNode {
  const hit = items.find(entry => entry.key === key);
  return hit === undefined ? null : infoboxValue(hit.value);
}

/** 侧栏固定资料行，按 SPEC_KEYS 顺序给值 */
function specRows(item: SubjectDetails): (readonly [string, ReactNode])[] {
  const infobox = item.infobox ?? [];
  const episodes =
    item.totalEpisodes !== null && item.totalEpisodes > 0
      ? `${item.totalEpisodes} 话`
      : infoboxOf(infobox, '话数');
  const values: Record<(typeof SPEC_KEYS)[number], ReactNode> = {
    中文名: item.nameCn === null || item.nameCn === '' ? null : item.nameCn,
    话数: episodes,
    放送开始: dateText(item.date) ?? infoboxOf(infobox, '放送开始'),
    原作: infoboxOf(infobox, '原作'),
    导演: infoboxOf(infobox, '导演'),
    动画制作: infoboxOf(infobox, '动画制作'),
    官方网站: infoboxOf(infobox, '官方网站')
  };
  return SPEC_KEYS.map(key => [key, values[key]] as const);
}

/** 评分分布转条形，最长一条占八成，其余按人数等比 */
function ratingBars(distribution: Record<string, number> | null | undefined): ReactNode {
  if (distribution === null || distribution === undefined) return null;
  const keys = Object.keys(distribution).sort((left, right) => Number(right) - Number(left));
  const peak = keys.reduce((max, key) => Math.max(max, distribution[key] ?? 0), 0);
  if (peak === 0) return null;
  return keys.map(key => (
    <Bar
      key={key}
      label={`${key} 分`}
      value={String(distribution[key] ?? 0)}
      ratio={((distribution[key] ?? 0) / peak) * BAR_FULL}
    />
  ));
}

/** 评分尾注：评分人数与排名 */
function scoreTail(item: SubjectDetails): ReactNode {
  const count = countText(item.ratingCount);
  const ranked = item.rank !== null && item.rank !== undefined;
  if (count === null && !ranked) return null;
  return (
    <span className="vDetailScoreTail">
      {count === null ? null : <span>{`${count} 人评分`}</span>}
      {count === null || !ranked ? null : (
        <span className="vDot" aria-hidden="true">
          ·
        </span>
      )}
      {ranked ? <RankTag value={item.rank} /> : null}
    </span>
  );
}

/** 收藏构成：比例条加双列数值 */
function collectionStats(stats: SubjectDetails['collectionStats']): ReactNode {
  if (stats === null) return null;
  const total = COLLECT_KEYS.reduce((sum, [key]) => sum + (stats[key] ?? 0), 0);
  return (
    <>
      <div className="vCollectBar">
        {COLLECT_KEYS.map(([key]) => (
          <i key={key} data-k={key} style={{ '--collectW': stats[key] ?? 0 } as CSSProperties} />
        ))}
      </div>
      <div className="vCollectGrid">
        {COLLECT_KEYS.map(([key, label]) => (
          <span className="vCollectItem" key={key}>
            <i className="vCollectDot" data-k={key} />
            <span>{label}</span>
            <b className="vCollectValue">{countText(stats[key]) ?? '0'}</b>
            {total === 0 ? null : (
              <small className="vCollectPct">
                {Math.round(((stats[key] ?? 0) / total) * 100)}%
              </small>
            )}
          </span>
        ))}
      </div>
    </>
  );
}

/** 作品详情视图 */
export function SubjectDetail({ data }: { data: ToolResultOf<'subject_details'> }): ReactNode {
  const item = data.data;
  const summary = item.summary ?? '';
  const bars = ratingBars(item.ratingDistribution);
  const stats = collectionStats(item.collectionStats);
  const score = scoreText(item.score);
  const episodes =
    item.totalEpisodes !== null && item.totalEpisodes > 0 ? `${item.totalEpisodes} 话` : null;
  const link = item.url ?? undefined;
  return (
    <>
      <div className="vDetailPanel">
        <div className="vDetailColMain">
          <div className="vDetailHeaderRow">
            <span className="vDetailMedia">
              <a className="vMediaLink" href={link} target="_blank" rel="noreferrer">
                <Poster src={item.image} name={item.name} />
              </a>
            </span>
            <div className="vDetailHeadBody">
              <h3 className="vDetailName">
                <a className="vDetailNameLink" href={link} target="_blank" rel="noreferrer">
                  {item.name}
                </a>
              </h3>
              <div className="vDetailFacts">
                <TypeTag type={item.type} label={item.typeLabel} />
                <MetaRow parts={[dateText(item.date), episodes]} />
              </div>
              {score === null ? null : (
                <div className="vDetailScoreBig">
                  {score}
                  <small>分</small>
                  <Stars value={item.score} />
                  {scoreTail(item)}
                </div>
              )}
            </div>
          </div>
          <Section
            title="简介"
            note={
              item.summaryTruncated === true
                ? `已截断（原文 ${countText(item.summaryTotalChars) ?? '未知'} 字）`
                : null
            }
          >
            {summary === '' ? (
              <p className="vProse">暂无简介</p>
            ) : (
              <p className="vDetailSummary">{summary}</p>
            )}
          </Section>
          {bars === null ? null : (
            <Section title="评分分布">
              <div className="vBars">{bars}</div>
            </Section>
          )}
        </div>
        <aside className="vDetailColSide">
          <Section title="资料">
            <Kv rows={specRows(item)} />
          </Section>
          {stats === null ? null : <Section title="收藏">{stats}</Section>}
        </aside>
      </div>
      <SiteLink data={data} />
    </>
  );
}
