/**
 * 修改前后对比
 *
 * 职责：逐字段展示修改前后的值。
 * 边界：不含字段语义，只按行渲染。
 */
import type { ReactNode } from 'react';
import { ContentRaw } from '../../ContentRaw';
import { isRecord, readFlag, readMaybeText, readText, reading } from '../../payload';

/** 一行对照 */
export interface CompareTableRowProps {
  /** 字段名（例：评分） */
  label: string;
  /** 修改前（例：8） */
  before: string;
  /** 修改后（例：9） */
  after: string;
  /** 是否真的变了（例：true） */
  changed: boolean;
}

/** 入参 */
export interface CompareTableProps {
  /** 区块标题（例：写入结果） */
  title?: string | undefined;
  /** 逐字段对照（例：[{"label":"评分","before":"8","after":"9","changed":true},{"label":"短评","before":"（空）","after":"神作","changed":true},{"label":"标签","before":"音乐","after":"音乐","changed":false}]） */
  rows: CompareTableRowProps[];
  /** 脚注（例：只列出被写入的字段） */
  note?: string | undefined;
}

/** 修改前后对比 */
export function CompareTable({ view }: { view: CompareTableProps }): ReactNode {
  if (!isRecord(view)) return <ContentRaw kind="CompareTable" data={view} />;
  if (!Array.isArray(view.rows)) return <ContentRaw kind="CompareTable" data={view} />;

  const r = reading('CompareTable');
  const rows: CompareTableRowProps[] = [];
  view.rows.forEach((row, index) => {
    if (!isRecord(row)) {
      r.miss(`rows[${index}]`, '不是一个对象');
      return;
    }
    const label = readText(r, row.label, `rows[${index}].label`);
    if (label === '') return;
    rows.push({
      label,
      before: readText(r, row.before, `rows[${index}].before`),
      after: readText(r, row.after, `rows[${index}].after`),
      changed: readFlag(r, row.changed, `rows[${index}].changed`, true),
    });
  });

  const title = readMaybeText(r, view.title, 'title');
  const note = readMaybeText(r, view.note, 'note');
  return (
    <section className="contentBlock contentCompare" aria-label={title === undefined || title === '' ? '修改对比' : title}>
      {title === undefined || title === '' ? null : <h3 className="contentBlockTitle">{title}</h3>}
      {rows.length === 0 ? (
        <p className="contentEmpty">没有可对比的字段。</p>
      ) : (
        <ul className="contentCompareList">
          {rows.map((row, index) => (
            <li key={`${row.label}-${index}`} className="contentCompareLine" data-changed={row.changed}>
              <span className="contentCompareField">{row.label}</span>
              <span className="contentCompareBefore">
                {row.changed ? <del>{row.before}</del> : row.before}
              </span>
              <span className="contentCompareArrow" aria-hidden="true">→</span>
              <span className="contentCompareAfter"><ins>{row.after}</ins></span>
              {row.changed ? <span className="contentCompareTag">已修改</span> : null}
            </li>
          ))}
        </ul>
      )}
      {note === undefined || note === '' ? null : <p className="contentNote">{note}</p>}
    </section>
  );
}
