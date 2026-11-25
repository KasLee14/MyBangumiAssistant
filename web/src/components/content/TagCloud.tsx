/**
 * 标签云
 *
 * 职责：渲染标签及其使用人数。
 * 边界：标签不可点，不做筛选交互。
 */
import type { ReactNode } from 'react';
import { GlareHover } from '../motion/vendor/GlareHover';
import { ContentRaw } from './ContentRaw';
import { isRecord, readFlag, readNumber, readText, reading } from './payload';

/** 一个标签 */
export interface TagCloudItemProps {
  /** 标签名（例：音乐） */
  name: string;
  /** 使用人数（例：1820） */
  count?: number;
  /** 选中态（例：true） */
  selected?: boolean;
}
/** 载荷就是标签数组本身 */
export type TagCloudProps = TagCloudItemProps[];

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

  return (
    <section className="contentBlock contentTags" aria-label="标签">
      {tags.length === 0 ? (
        <p className="contentEmpty">没有可展示的标签。</p>
      ) : (
        <GlareHover
          className="contentTagGlare"
          width="100%"
          height="auto"
          borderColor="transparent"
          borderRadius="var(--app-radius-control)"
          glareColor="color-mix(in srgb, var(--bgm-surface) 32%, transparent)"
          playOnce
        >
          <ul className="contentTagCloud">
            {tags.map((tag, index) => (
              <li key={`${tag.name}-${index}`} className="contentTagCloudItem">
                <span className="contentTag" data-selected={tag.selected === true}>
                  {tag.name}
                  {tag.count === undefined ? null : <span className="contentTagCount">{tag.count}</span>}
                </span>
              </li>
            ))}
          </ul>
        </GlareHover>
      )}
    </section>
  );
}
