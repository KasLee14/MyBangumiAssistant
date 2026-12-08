/**
 * 人物列表视图
 *
 * 职责：渲染人物头像砖网格与按职位分组的人名行。
 * 边界：只读人物摘要，不判空、不做分页。
 */
import { Fragment, type ReactNode } from 'react';

import type { PersonSummary, ToolResultOf } from '@bgm/contract';

import { careerText, personTypeText } from '../../format';
import { SiteLink } from '../../parts/SiteLink';
import { Tile, TileGrid } from '../../parts/Tile';

/** 人物列表入参 */
export type PersonListData = ToolResultOf<'person_search'> | ToolResultOf<'subject_persons'>;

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

/** 人物搜索：头像砖网格 */
function searchBody(items: readonly PersonSummary[]): ReactNode {
  return (
    <TileGrid>
      {items.map((item, index) => (
        <Tile
          key={`${item.id ?? 'x'}-${index}`}
          url={item.url}
          src={item.image}
          name={item.name}
          meta={roleText(item)}
        />
      ))}
    </TileGrid>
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
          <span className="vStaffLineKey">
            {key}
            <span className="vGroupCount">{list.length}</span>
          </span>
          <span className="vStaffLineBody">
            {list.map((item, index) => (
              <Fragment key={`${item.id ?? 'x'}-${index}`}>
                {index === 0 ? null : <span className="vStaffSep">、</span>}
                <a
                  className="vStaffName"
                  href={item.url ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                >
                  {item.name}
                </a>
                {epsText(item.eps) === null ? null : (
                  <span className="vMuted">{`（${epsText(item.eps)}）`}</span>
                )}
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
