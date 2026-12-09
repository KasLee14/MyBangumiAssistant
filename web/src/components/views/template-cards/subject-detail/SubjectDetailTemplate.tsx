/**
 * 详情面板模板
 *
 * 职责：渲染两栏详情头部、正文区块与侧栏资料。
 * 边界：只消费详情参数，不判断结果种类。
 */
import { Fragment, type CSSProperties, type ReactNode } from 'react';

import { countText, scoreText } from '../../format';
import { RankTag, Stars, TypeTag } from '../../parts/Badges';
import { KvRows } from '../../parts/KvRows';
import { Bar, MetaRow, Section } from '../../parts/Meta';
import { Poster } from '../../parts/Poster';
import { SiteFooter } from '../../parts/SiteLink';
import type {
  DetailCollectStats,
  DetailScore,
  DetailSection,
  SubjectDetailTemplateProps
} from './types';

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

/** 评分分布转条形，最长一条占八成 */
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
function scoreTail(score: DetailScore): ReactNode {
  const count = countText(score.count);
  const ranked = score.rank !== null && score.rank > 0;
  if (count === null && !ranked) return null;
  return (
    <span className="vDetailScoreTail">
      {count === null ? null : <span>{`${count} 人评分`}</span>}
      {count === null || !ranked ? null : (
        <span className="vDot" aria-hidden="true">
          ·
        </span>
      )}
      {ranked ? <RankTag value={score.rank} /> : null}
    </span>
  );
}

/** 评分大字：缺失不渲染 */
function scoreBlock(score: DetailScore): ReactNode {
  const shown = scoreText(score.value);
  if (shown === null) return null;
  return (
    <div className="vDetailScoreBig">
      {shown}
      <small>分</small>
      <Stars value={score.value} />
      {scoreTail(score)}
    </div>
  );
}

/** 收藏构成：比例条加双列数值 */
function collectStats(stats: DetailCollectStats): ReactNode {
  const total = COLLECT_KEYS.reduce((sum, [key]) => sum + (stats[key] ?? 0), 0);
  return (
    <>
      <div className="vStatBar">
        {COLLECT_KEYS.map(([key]) => (
          <i key={key} data-k={key} style={{ '--collectW': stats[key] ?? 0 } as CSSProperties} />
        ))}
      </div>
      <div className="vStatGrid">
        {COLLECT_KEYS.map(([key, label]) => (
          <span className="vStatItem" key={key}>
            <i className="vStatDot" data-k={key} />
            <span>{label}</span>
            <b className="vStatValue">{countText(stats[key]) ?? '0'}</b>
            {total === 0 ? null : (
              <small className="vStatPct">{Math.round(((stats[key] ?? 0) / total) * 100)}%</small>
            )}
          </span>
        ))}
      </div>
    </>
  );
}

/** 区块：按类别取标题与内容 */
function sectionView(section: DetailSection): ReactNode {
  if (section.kind === 'bars') {
    const bars = ratingBars(section.distribution);
    return bars === null ? null : (
      <Section title="评分分布">
        <div className="vDetailBars">{bars}</div>
      </Section>
    );
  }
  if (section.kind === 'collect') {
    return section.stats === null ? null : (
      <Section title="收藏">{collectStats(section.stats)}</Section>
    );
  }
  if (section.kind === 'kv') {
    return (
      <Section title={section.title ?? '资料'}>
        <KvRows rows={section.rows} />
      </Section>
    );
  }
  return (
    <Section title="简介" note={section.note ?? null}>
      {section.text === '' ? (
        <p className="vProse">{section.emptyText ?? '暂无简介'}</p>
      ) : (
        <p className="vDetailSummary">{section.text}</p>
      )}
    </Section>
  );
}

/** 详情面板模板 */
export function SubjectDetailTemplate({
  media,
  name,
  url,
  facts,
  score,
  sections,
  aside,
  footer
}: SubjectDetailTemplateProps): ReactNode {
  const link = url ?? undefined;
  return (
    <>
      <div className="vDetailPanel">
        <div className="vDetailColMain">
          <div className="vDetailHeaderRow">
            <span className="vDetailMedia">
              <a className="vMediaLink" href={link} target="_blank" rel="noreferrer">
                <Poster src={media.src} name={name} />
              </a>
            </span>
            <div className="vDetailHeadBody">
              <h3 className="vDetailName">
                <a className="vDetailNameLink" href={link} target="_blank" rel="noreferrer">
                  {name}
                </a>
              </h3>
              <div className="vDetailFacts">
                {facts.tag === null || facts.tag === undefined ? null : (
                  <TypeTag type={facts.tag.type} label={facts.tag.label} />
                )}
                <MetaRow parts={facts.meta} />
              </div>
              {scoreBlock(score)}
            </div>
          </div>
          {sections.map((section, index) => (
            <Fragment key={index}>{sectionView(section)}</Fragment>
          ))}
        </div>
        {aside === undefined ? null : (
          <aside className="vDetailColSide">
            {aside.map((section, index) => (
              <Fragment key={index}>{sectionView(section)}</Fragment>
            ))}
          </aside>
        )}
      </div>
      <SiteFooter footer={footer} />
    </>
  );
}
