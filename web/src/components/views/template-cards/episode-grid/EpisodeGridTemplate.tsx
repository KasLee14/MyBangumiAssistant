/**
 * 章节格模板
 *
 * 职责：按类型分组渲染编号加标题的章节格。
 * 边界：只分组与排版，不判断结果种类。
 */
import type { ReactNode } from 'react';

import { Group } from '../../parts/Meta';
import { SiteFooter } from '../../parts/SiteLink';
import type { EpisodeGridItem, EpisodeGridTemplateProps } from './types';

/** 类型缺失时的分组名 */
const DEFAULT_TYPE = '正片';

/** 集号文本：优先集号，其次排序键 */
function episodeNo(item: EpisodeGridItem): string {
  if (item.ep !== null) return String(item.ep).padStart(2, '0');
  if (item.sort !== null) return String(item.sort);
  return 'SP';
}

/** 中文名优先，缺失回退原名 */
function titleOf(item: EpisodeGridItem): string {
  const cn = item.nameCn;
  return cn !== null && cn !== undefined && cn !== '' ? cn : item.name;
}

/** 章节格模板 */
export function EpisodeGridTemplate({
  items,
  fallbackGroup = DEFAULT_TYPE,
  unit = '集',
  footer
}: EpisodeGridTemplateProps): ReactNode {
  if (items.length === 0) return null;
  const buckets = new Map<string, EpisodeGridItem[]>();
  for (const item of items) {
    const raw = item.group;
    const key = raw === null || raw === undefined || raw === '' ? fallbackGroup : raw;
    const bucket = buckets.get(key);
    if (bucket === undefined) buckets.set(key, [item]);
    else bucket.push(item);
  }
  return (
    <>
      {[...buckets].map(([key, list]) => (
        <Group key={key} title={key} count={`${list.length} ${unit}`}>
          <ul className="vEpBlocks vEpBlocksWide">
            {list.map((item, index) => (
              <li className="vEpBlock vEpBlockWide" key={`${item.id ?? 'x'}-${index}`}>
                <a
                  className="vEpBlockLink"
                  href={item.url ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="vEpBlockNo">{episodeNo(item)}</span>
                  <span className="vEpBlockName">{titleOf(item)}</span>
                </a>
              </li>
            ))}
          </ul>
        </Group>
      ))}
      <SiteFooter footer={footer} />
    </>
  );
}
