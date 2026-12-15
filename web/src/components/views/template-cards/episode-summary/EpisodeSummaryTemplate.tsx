/**
 * 单集摘要模板
 *
 * 职责：一行交代集号标题元信息，简介作正文。
 * 边界：只消费摘要参数，不判断结果种类。
 */
import type { ReactNode } from 'react';

import { MetaRow, Section } from '../../parts/Meta';
import { SiteFooter } from '../../parts/SiteLink';
import type { EpisodeSummaryTemplateProps } from './types';

/** 单集摘要模板 */
export function EpisodeSummaryTemplate({
  number,
  name,
  nameCn,
  url,
  meta,
  summary,
  footer
}: EpisodeSummaryTemplateProps): ReactNode {
  const cn =
    nameCn === null || nameCn === undefined || nameCn === '' || nameCn === name ? null : nameCn;
  const link = url ?? undefined;
  return (
    <>
      <div className="vEpSumLine">
        {number === null || number === undefined ? null : (
          <span className="vEpSumNo">{number}</span>
        )}
        <span className="vEpSumBody">
          <span className="vEpSumName">
            <a className="vEpSumNameLink" href={link} target="_blank" rel="noreferrer">
              {name}
            </a>
            {cn === null ? null : <span className="vEpSumCn">{cn}</span>}
          </span>
          <span className="vLineMeta">
            <MetaRow parts={meta} />
          </span>
        </span>
      </div>
      {summary === null || summary === undefined ? null : (
        <Section title="简介" note={summary.note ?? null}>
          <p className="vProse">{summary.text}</p>
        </Section>
      )}
      <SiteFooter footer={footer} />
    </>
  );
}
