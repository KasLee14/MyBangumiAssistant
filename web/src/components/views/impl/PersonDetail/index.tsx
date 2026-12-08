/**
 * 人物与角色详情视图
 *
 * 职责：按统一档案布局渲染立绘左栏、标题行资料与简介。
 * 边界：只读详情载荷，缺字段整行省略。
 */
import type { ReactNode } from 'react';

import type {
  Bio,
  CharacterDetails,
  InfoboxItem,
  PersonDetails,
  ToolResultOf
} from '@bgm/contract';

import { careerText, characterTypeText, countText, genderText, personTypeText } from '../../format';
import { Kv, Section } from '../../parts/Meta';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';
import { TextLink } from '../../parts/TextLink';

/** 人物详情入参 */
export type PersonDetailData = ToolResultOf<'person_details'> | ToolResultOf<'character_details'>;

/** 资料前 N 行的上限 */
const INFOBOX_LIMIT = 10;

/** 生日文本，缺失部分省略 */
function birthText(bio: Bio): string | null {
  const parts = [bio.birthYear, bio.birthMonth, bio.birthDay].filter(
    (value): value is number => value !== null
  );
  return parts.length === 0 ? null : parts.join(' / ');
}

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

/** 资料行：infobox 前 N 行再加 bio 去重 */
function profileRows(
  item: PersonDetails | CharacterDetails,
  extra: readonly (readonly [string, ReactNode])[]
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

/** 标题旁的收藏数 */
function collectText(item: PersonDetails | CharacterDetails): string | null {
  return item.stats === null ? null : `${countText(item.stats.collects) ?? '0'} 人收藏`;
}

/** 职业行：人物取职业，角色取类型名 */
function roleText(data: PersonDetailData): string | null {
  if (data.kind === 'person_details') return careerText(data.data.career);
  return data.data.typeLabel ?? characterTypeText(data.data.type);
}

/** 人物类型行：角色没有这一行 */
function personKindText(data: PersonDetailData): string | null {
  return data.kind === 'person_details' ? personTypeText(data.data.type) : null;
}

/** 截断提示文本 */
function summaryNote(item: PersonDetails | CharacterDetails): string | null {
  if (item.summaryTruncated !== true) return null;
  return `已截断（原文 ${countText(item.summaryTotalChars) ?? '未知'} 字）`;
}

/** 人物与角色共用的档案布局 */
function dossier(data: PersonDetailData): ReactNode {
  const item = data.data;
  const summary = item.summary ?? '';
  const role = roleText(data);
  const kind = personKindText(data);
  const collects = collectText(item);
  const rows = profileRows(item, [
    ['性别', genderText(item.bio.gender)],
    ['生日', birthText(item.bio)]
  ]);
  const link = item.url ?? undefined;
  return (
    <div className="vDossierCols vDossierColsWide">
      <div className="vFigureCol">
        <a className="vFrameLink" href={link} target="_blank" rel="noreferrer">
          <Poster src={item.image} name={item.name} shape="frame" />
        </a>
      </div>
      <div className="vDossierCol">
        <div className="vNameRow">
          <h3 className="vDetailName">
            <a className="vDetailNameLink" href={link} target="_blank" rel="noreferrer">
              {item.name}
            </a>
          </h3>
          {collects === null ? null : <span className="vCollectCount">{collects}</span>}
        </div>
        {role === null && kind === null ? null : (
          <div className="vDetailFacts">
            {role === null ? null : <span className="vRel">{role}</span>}
            {kind === null ? null : <span>{kind}</span>}
          </div>
        )}
        <Kv rows={rows} />
        {summary === '' ? null : (
          <Section title="简介" note={summaryNote(item)}>
            <p className="vProse">{summary}</p>
          </Section>
        )}
      </div>
    </div>
  );
}

/** 人物与角色详情视图 */
export function PersonDetail({ data }: { data: PersonDetailData }): ReactNode {
  return (
    <>
      {dossier(data)}
      <SiteLink data={data} />
    </>
  );
}
