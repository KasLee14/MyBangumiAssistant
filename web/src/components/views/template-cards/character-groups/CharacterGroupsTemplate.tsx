/**
 * 角色分组模板
 *
 * 职责：按定位分组渲染立绘卡、名单行与胶囊。
 * 边界：只分组与排版，不判断结果种类。
 */
import type { ReactNode } from 'react';

import { SiteFooter } from '../../parts/SiteLink';
import { CharChip, CharLead, CharLine, GroupHead } from './parts';
import type { CharacterGroupItem, CharacterGroupsTemplateProps } from './types';

/** 默认组序：主角、配角、闲角 */
const GROUP_ORDER: readonly string[] = ['主角', '配角', '闲角'];

/** 缺定位时的组名 */
const OTHER_GROUP = '其他';

/** 组排序权重，未列出的排最后 */
function groupRank(key: string, order: readonly string[]): number {
  const index = order.indexOf(key);
  return index < 0 ? order.length : index;
}

/** 按分组键分桶并按组序排序 */
function grouped(
  items: readonly CharacterGroupItem[],
  order: readonly string[],
  fallback: string
): { key: string; items: CharacterGroupItem[] }[] {
  const buckets = new Map<string, CharacterGroupItem[]>();
  for (const item of items) {
    const raw = item.group;
    const key = raw === null || raw === undefined || raw === '' ? fallback : raw;
    const bucket = buckets.get(key);
    if (bucket === undefined) buckets.set(key, [item]);
    else bucket.push(item);
  }
  return [...buckets]
    .map(([key, list]) => ({ key, items: list }))
    .sort((left, right) => groupRank(left.key, order) - groupRank(right.key, order));
}

/** 角色分组模板 */
export function CharacterGroupsTemplate({
  items,
  leadGroup = '主角',
  minorGroups = [],
  order = GROUP_ORDER,
  fallbackGroup = OTHER_GROUP,
  footer
}: CharacterGroupsTemplateProps): ReactNode {
  if (items.length === 0) return null;
  return (
    <>
      {grouped(items, order, fallbackGroup).map(group => (
        <section className="vCharGroup" key={group.key}>
          <GroupHead title={group.key} count={group.items.length} />
          {group.key === leadGroup ? (
            <ul className="vCharLeads">
              {group.items.map((item, index) => (
                <CharLead item={item} key={`${item.id ?? 'x'}-${index}`} />
              ))}
            </ul>
          ) : minorGroups.includes(group.key) ? (
            <ul className="vCharChips">
              {group.items.map((item, index) => (
                <CharChip item={item} key={`${item.id ?? 'x'}-${index}`} />
              ))}
            </ul>
          ) : (
            <ul className="vCharLines">
              {group.items.map((item, index) => (
                <CharLine item={item} key={`${item.id ?? 'x'}-${index}`} />
              ))}
            </ul>
          )}
        </section>
      ))}
      <SiteFooter footer={footer} />
    </>
  );
}
