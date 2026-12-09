/**
 * 档案模板
 *
 * 职责：渲染相框、标题资料与简介的单实体档案。
 * 边界：只消费档案参数，不判断结果种类。
 */
import type { ReactNode } from 'react';

import { KvRows } from '../../parts/KvRows';
import { Section } from '../../parts/Meta';
import { Poster } from '../../parts/Poster';
import { SiteFooter } from '../../parts/SiteLink';
import type { DossierTemplateProps } from './types';

/** 档案模板 */
export function DossierTemplate({
  name,
  image,
  url,
  collects,
  facts,
  rows,
  summary,
  footer
}: DossierTemplateProps): ReactNode {
  const link = url ?? undefined;
  const lead = facts.lead ?? null;
  const kind = facts.kind ?? null;
  return (
    <>
      <div className="vDossierCols vDossierColsWide">
        <div className="vFigureCol">
          <a className="vFrameLink" href={link} target="_blank" rel="noreferrer">
            <Poster src={image} name={name} shape="frame" fit="contain" />
          </a>
        </div>
        <div className="vDossierCol">
          <div className="vNameRow">
            <h3 className="vDetailName">
              <a className="vDetailNameLink" href={link} target="_blank" rel="noreferrer">
                {name}
              </a>
            </h3>
            {collects === null ? null : <span className="vDossierCount">{collects}</span>}
          </div>
          {lead === null && kind === null ? null : (
            <div className="vDetailFacts">
              {lead === null ? null : <span className="vRel">{lead}</span>}
              {kind === null ? null : <span>{kind}</span>}
            </div>
          )}
          <KvRows rows={rows} />
          {summary === null || summary === undefined ? null : (
            <Section title="简介" note={summary.note ?? null}>
              <p className="vProse">{summary.text}</p>
            </Section>
          )}
        </div>
      </div>
      <SiteFooter footer={footer} />
    </>
  );
}
