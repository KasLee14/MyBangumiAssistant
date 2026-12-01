/**
 * 人物与角色详情视图
 *
 * 职责：按 kind 渲染人物紧凑卡与大立绘角色档案。
 * 边界：只读详情载荷，缺字段整行省略。
 */
import type { ReactNode } from 'react';
import type {
  Bio, CharacterDetails, InfoboxItem, PersonDetails, ToolResultOf,
} from '@bgm/contract';
import { careerText, characterTypeText, countText, genderText, personTypeText } from '../../format';
import { Kv, MetaRow, Section } from '../../parts/Meta';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 人物详情入参 */
export type PersonDetailData =
  | ToolResultOf<'person_details'>
  | ToolResultOf<'character_details'>;

/** 资料前 N 行的上限 */
const INFOBOX_LIMIT = 10;

/** 生日文本，缺失部分省略 */
function birthText(bio: Bio): string | null {
  const parts = [bio.birthYear, bio.birthMonth, bio.birthDay]
    .filter((value): value is number => value !== null);
  return parts.length === 0 ? null : parts.join(' / ');
}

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

/** 资料行：infobox 前 N 行再加 bio 去重 */
function profileRows(
  item: PersonDetails | CharacterDetails,
  extra: readonly (readonly [string, ReactNode])[],
): (readonly [string, ReactNode])[] {
  const rows: (readonly [string, ReactNode])[] = (item.infobox ?? [])
    .slice(0, INFOBOX_LIMIT)
    .map(entry => [entry.key, infoboxValue(entry.value)] as const);
  const seen = new Set(rows.map(row => row[0]));
  for (const row of extra) {
    if (row[1] === null || row[1] === undefined || row[1] === '') continue;
    if (seen.has(row[0])) continue;
    rows.push(row);
  }
  return rows;
}

/** 截断提示文本 */
function summaryNote(item: PersonDetails | CharacterDetails): string | null {
  if (item.summaryTruncated !== true) return null;
  return `已截断（原文 ${countText(item.summaryTotalChars) ?? '未知'} 字）`;
}

/** 人物紧凑卡 */
function personCard(item: PersonDetails): ReactNode {
  const career = careerText(item.career);
  const summary = item.summary ?? '';
  const rows = profileRows(item, [
    ['性别', genderText(item.bio.gender)],
    ['生日', birthText(item.bio)],
  ]);
  return (
    <div className="vPersonHead">
      <a className="vPersonHeadLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <span className="vPersonMedia"><Poster src={item.image} name={item.name} fit="contain" /></span>
      </a>
      <div className="vPersonHeadBody">
        <h3 className="vDetailName">
          <a className="vDetailNameLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">{item.name}</a>
        </h3>
        <div className="vDetailFacts">
          {career === null ? null : <span className="vRel">{career}</span>}
          <MetaRow parts={[
            personTypeText(item.type),
            item.stats === null ? null : `${countText(item.stats.collects) ?? '0'} 人收藏`,
          ]} />
        </div>
        {summary === '' ? null : <p className="vDetailSummary">{summary}</p>}
        {summaryNote(item) === null ? null : <p className="vSectionNote">{summaryNote(item)}</p>}
        <Kv rows={rows} />
      </div>
    </div>
  );
}

/** 角色大立绘档案 */
function characterDossier(item: CharacterDetails): ReactNode {
  const summary = item.summary ?? '';
  const rows = profileRows(item, [
    ['性别', genderText(item.bio.gender)],
    ['生日', birthText(item.bio)],
    ['收藏', item.stats === null ? null : `${countText(item.stats.collects) ?? '0'} 人`],
  ]);
  const role = item.typeLabel ?? characterTypeText(item.type) ?? '角色';
  return (
    <div className="vDossierCols vDossierColsWide">
      <div className="vFigureCol">
        <Poster src={item.image} name={item.name} shape="figure" fit="contain" />
      </div>
      <div className="vDossierCol">
        <h3 className="vDetailName">
          <a className="vDetailNameLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">{item.name}</a>
        </h3>
        <p className="vPersonRole">{role}</p>
        <Kv rows={rows} />
        {summary === '' ? null : (
          <Section title="简介" note={summaryNote(item)}><p className="vProse">{summary}</p></Section>
        )}
      </div>
    </div>
  );
}

/** 人物与角色详情视图 */
export function PersonDetail({ data }: { data: PersonDetailData }): ReactNode {
  return (
    <>
      {data.kind === 'person_details' ? personCard(data.data) : characterDossier(data.data)}
      <SiteLink data={data} />
    </>
  );
}
