/**
 * 人物列表视图
 *
 * 职责：渲染人物卡片、横条卡与按职位分组的人名行。
 * 边界：只读人物摘要，不判空、不做分页。
 */
import { Fragment, type ReactNode } from 'react';
import type { PersonSummary, ToolResultOf } from '@bgm/contract';
import { careerText, personTypeText } from '../../format';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 人物列表入参 */
export type PersonListData =
  | ToolResultOf<'person_search'>
  | ToolResultOf<'subject_persons'>;

/** 多人结果走横条卡的阈值 */
const CARD_LIMIT = 4;

/** 制作者条目 */
type StaffPerson = PersonSummary & { eps?: string };

/** 职业文本，缺职业退回人物类型 */
function roleText(item: PersonSummary): string | null {
  return careerText(item.career) ?? personTypeText(item.type);
}

/** 集数文本：纯数字补成「全 N 话」，其余原样 */
function epsText(value: string | undefined): string | null {
  if (value === undefined || value === '') return null;
  return /^\d+$/.test(value) ? `全 ${value} 话` : value;
}

/** 卡片网格里的人 */
function PersonCard({ item }: { item: PersonSummary }): ReactNode {
  const role = roleText(item);
  return (
    <li className="vCard">
      <a className="vCardLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={item.image} name={item.name} fit="contain" />
        <span className="vCardBody">
          <span className="vCardName">{item.name}</span>
          {role === null ? null : <span className="vCardCn">{role}</span>}
        </span>
      </a>
    </li>
  );
}

/** 横条卡里的人 */
function PersonStrip({ item }: { item: PersonSummary }): ReactNode {
  const role = roleText(item);
  return (
    <li className="vStrip">
      <a className="vStripLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={item.image} name={item.name} shape="rectMd" fit="contain" />
        <span className="vStripBody">
          <span className="vStripName">{item.name}</span>
          {role === null ? null : <span className="vStripMeta">{role}</span>}
        </span>
      </a>
    </li>
  );
}

/** 人物搜索：少量卡片网格，多量横条卡 */
function searchBody(items: readonly PersonSummary[]): ReactNode {
  if (items.length <= CARD_LIMIT) {
    return (
      <ul className="vGrid" data-cols="4">
        {items.map((item, index) => <PersonCard key={`${item.id ?? 'x'}-${index}`} item={item} />)}
      </ul>
    );
  }
  return (
    <ul className="vStrips">
      {items.map((item, index) => <PersonStrip key={`${item.id ?? 'x'}-${index}`} item={item} />)}
    </ul>
  );
}

/** 按职位分组的人名行 */
function staffLines(items: readonly StaffPerson[]): ReactNode {
  const buckets = new Map<string, StaffPerson[]>();
  for (const item of items) {
    const key = item.relation !== undefined && item.relation !== '' ? item.relation : '其他';
    const list = buckets.get(key);
    if (list === undefined) buckets.set(key, [item]);
    else list.push(item);
  }
  const ordered = [...buckets].sort((left, right) => right[1].length - left[1].length);
  return (
    <ul className="vStaffLines">
      {ordered.map(([key, list]) => (
        <li className="vStaffLine" key={key}>
          <span className="vStaffLineKey">{key}<span className="vGroupCount">{list.length}</span></span>
          <span className="vStaffLineBody">
            {list.map((item, index) => (
              <Fragment key={`${item.id ?? 'x'}-${index}`}>
                {index === 0 ? null : <span className="vStaffSep">、</span>}
                <a className="vStaffName" href={item.url ?? undefined} target="_blank" rel="noreferrer">{item.name}</a>
                {epsText(item.eps) === null ? null : <span className="vMuted">{`（${epsText(item.eps)}）`}</span>}
              </Fragment>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** 人物列表视图 */
export function PersonList({ data }: { data: PersonListData }): ReactNode {
  if (data.data.length === 0) return null;
  return (
    <>
      {data.kind === 'person_search' ? searchBody(data.data) : null}
      {data.kind === 'subject_persons' ? staffLines(data.data) : null}
      <SiteLink data={data} />
    </>
  );
}
