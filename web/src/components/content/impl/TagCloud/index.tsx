/**
 * 标签云
 *
 * 职责：渲染标签及其使用人数。
 * 边界：标签不可点，不做筛选交互。
 */
import type { ReactNode } from 'react';
import { HoverSheen } from '../../../motion/HoverSheen';
import { ContentRaw } from '../../ContentRaw';
import { isRecord, readFlag, readNumber, readText, reading } from '../../payload';

/** 一个标签 */
export interface TagCloudItemProps {
  /** 标签名（例：音乐） */
  name: string;
  /** 使用人数（例：1820） */
  count?: number | undefined;
  /** 选中态（例：true） */
  selected?: boolean | undefined;
}
/** 载荷就是标签数组本身 */
export type TagCloudProps = TagCloudItemProps[];

/** 按人数占比分三档 */
function weightOf(count: number | undefined, max: number): 'high' | 'mid' | 'low' {
  if (count === undefined || max <= 0) return 'mid';
  const ratio = count / max;
  return ratio >= 0.66 ? 'high' : ratio >= 0.33 ? 'mid' : 'low';
}

/** 标签云 */
export function TagCloud({ view }: { view: TagCloudProps }): ReactNode {
  if (!Array.isArray(view)) return <ContentRaw kind="TagCloud" data={view} />;

  const r = reading('TagCloud');
  const tags: TagCloudItemProps[] = [];
  view.forEach((entry, index) => {
    if (!isRecord(entry)) {
      r.miss(`[${index}]`, '不是一个对象');
      return;
    }
    const name = readText(r, entry.name, `[${index}].name`);
    if (name === '') return;

    const count = readNumber(r, entry.count, `[${index}].count`);
    const selected = readFlag(r, entry.selected, `[${index}].selected`, false);
    tags.push({ name, ...(count === undefined ? {} : { count }), ...(selected ? { selected: true } : {}) });
  });

  const maxCount = tags.reduce((max, tag) => Math.max(max, tag.count ?? 0), 0);

  return (
    <section className="contentBlock contentTags" aria-label="标签">
      {tags.length === 0 ? (
        <p className="contentEmpty">没有可展示的标签。</p>
      ) : (
        <HoverSheen>
          <ul className="contentTagCloud">
            {tags.map((tag, index) => (
              <li key={`${tag.name}-${index}`} className="contentTagCloudItem">
                <span
                  className="contentTag"
                  data-selected={tag.selected === true}
                  data-weight={weightOf(tag.count, maxCount)}
                >
                  {tag.name}
                  {tag.count === undefined ? null : <span className="contentTagCount">{tag.count}</span>}
                </span>
              </li>
            ))}
          </ul>
        </HoverSheen>
      )}
    </section>
  );
}
