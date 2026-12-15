/**
 * 名单分组模板
 *
 * 职责：按职位分组渲染人名行，人名以顿号连接。
 * 边界：只分组与排版，不判断结果种类。
 */
import { Fragment, type ReactNode } from 'react';

import { SiteFooter } from '../../parts/SiteLink';
import type { StaffGroupItem, StaffGroupsTemplateProps } from './types';

/** 缺职位时的组名 */
const OTHER_GROUP = '其他';

/** 集数文本：纯数字补成「全 N 话」 */
function epsText(value: string | undefined): string | null {
  if (value === undefined || value === '') return null;
  return /^\d+$/.test(value) ? `全 ${value} 话` : value;
}

/** 名单分组模板 */
export function StaffGroupsTemplate({
  items,
  fallbackGroup = OTHER_GROUP,
  footer
}: StaffGroupsTemplateProps): ReactNode {
  if (items.length === 0) return null;
  const buckets = new Map<string, StaffGroupItem[]>();
  for (const item of items) {
    const raw = item.group;
    const key = raw === null || raw === undefined || raw === '' ? fallbackGroup : raw;
    const bucket = buckets.get(key);
    if (bucket === undefined) buckets.set(key, [item]);
    else bucket.push(item);
  }
  const ordered = [...buckets].sort((left, right) => right[1].length - left[1].length);
  return (
    <>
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
      <SiteFooter footer={footer} />
    </>
  );
}
