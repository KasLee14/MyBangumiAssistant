/**
 * 可排序数据表格
 *
 * 职责：渲染表格并按列做本地排序。
 * 边界：不改宿主给的行，只改显示顺序。
 */
import { useState, type ReactNode } from 'react';
import { ContentRaw } from '../../ContentRaw';
import { isRecord, readChoice, readMaybeText, readText, reading } from '../../payload';

/** 一列 */
export interface DataTableColumnProps {
  /** 取值键，同时是 React key（例：ep） */
  key: string;
  /** 表头文字（例：话） */
  label: string;
  /** 对齐方式（例：right） */
  align?: 'left' | 'right' | undefined;
}

/** 入参 */
export interface DataTableProps {
  /** 区块标题（例：章节列表） */
  title?: string | undefined;
  /** 列定义（例：[{"key":"ep","label":"话","align":"right"},{"key":"title","label":"标题"}]） */
  columns: DataTableColumnProps[];
  /** 每行按列 key 取值（例：[{"ep":"1","title":"轻音部！"},{"ep":"2","title":"乐器！"},{"ep":"10","title":"合宿！"}]） */
  rows: Record<string, string>[];
  /** 关键列：该列的值走主色深字（例：ep） */
  keyColumn?: string | undefined;
  /** 当前行：按关键列的值匹配（例：2） */
  currentRow?: string | undefined;
  /** 脚注（例：共 13 话，展示前 3 话） */
  note?: string | undefined;
}

/** 对齐候选 */
const ALIGNS = ['left', 'right'] as const;
/** 当前排序 */
type SortState = { key: string; desc: boolean } | null;

/** 取单元格文本 */
function cellText(row: Record<string, string>, key: string): string | undefined {
  return Object.hasOwn(row, key) ? row[key] : undefined;
}

/** 可排序的数据表格 */
export function DataTable({ view }: { view: DataTableProps }): ReactNode {
  const [sort, setSort] = useState<SortState>(null);
  const [expanded, setExpanded] = useState(false);
  if (!isRecord(view)) return <ContentRaw kind="DataTable" data={view} />;
  if (!Array.isArray(view.columns) || !Array.isArray(view.rows)) return <ContentRaw kind="DataTable" data={view} />;

  const r = reading('DataTable');
  const columns: DataTableColumnProps[] = [];
  view.columns.forEach((column, index) => {
    if (!isRecord(column)) {
      r.miss(`columns[${index}]`, '不是一个对象');
      return;
    }
    const key = readText(r, column.key, `columns[${index}].key`);
    if (key === '') return;
    const label = readText(r, column.label, `columns[${index}].label`);
    columns.push({
      key,
      label: label === '' ? key : label,
      align: readChoice(r, column.align, `columns[${index}].align`, ALIGNS, 'left'),
    });
  });

  const rows: Record<string, string>[] = [];
  view.rows.forEach((row, index) => {
    if (!isRecord(row)) {
      r.miss(`rows[${index}]`, '不是一个对象');
      rows.push({});
      return;
    }
    const cells: Record<string, string> = {};
    for (const [key, cell] of Object.entries(row)) {
      if (typeof cell === 'string') cells[key] = cell;
      else if (cell !== undefined) r.miss(`rows[${index}].${key}`, '不是字符串');
    }
    rows.push(cells);
  });

  const title = readMaybeText(r, view.title, 'title');
  const note = readMaybeText(r, view.note, 'note');
  const keyColumn = readMaybeText(r, view.keyColumn, 'keyColumn');
  const currentRow = readMaybeText(r, view.currentRow, 'currentRow');
  const primaryKey = columns[0]?.key ?? '';
  const currentKey = keyColumn ?? primaryKey;

  const sorted = sort === null ? rows : rows.slice().sort((left, right) => {
    const a = cellText(left, sort.key) ?? '';
    const b = cellText(right, sort.key) ?? '';
    if (a === '' && b === '') return 0;
    if (a === '') return 1;
    if (b === '') return -1;
    const order = a.localeCompare(b, 'zh-Hans-CN', { numeric: true });
    return sort.desc ? -order : order;
  });
  const visible = expanded ? sorted : sorted.slice(0, 10);
  const hidden = sorted.length - visible.length;

  function toggle(key: string): void {
    setSort(current => current !== null && current.key === key ? { key, desc: !current.desc } : { key, desc: false });
  }

  function sortOf(key: string): 'ascending' | 'descending' | 'none' {
    if (sort === null || sort.key !== key) return 'none';
    return sort.desc ? 'descending' : 'ascending';
  }

  return (
    <section className="contentBlock contentTableBlock" aria-label={title === undefined || title === '' ? '数据表格' : title}>
      {title === undefined || title === '' ? null : <h3 className="contentBlockTitle">{title}</h3>}
      {columns.length === 0 ? (
        <p className="contentEmpty">没有可展示的列。</p>
      ) : (
        <div className="contentTableScroll">
          <table className="contentTable">
            {title === undefined || title === '' ? null : <caption className="contentTableCaption">{title}</caption>}
            <thead>
              <tr>
                {columns.map(column => (
                  <th
                    key={column.key}
                    scope="col"
                    className="contentTableCell"
                    data-align={column.align ?? 'left'}
                    aria-sort={sortOf(column.key)}
                  >
                    <button type="button" className="contentTableSort" onClick={() => toggle(column.key)}>
                      {column.label}
                      <span className="contentTableSortMark" aria-hidden="true">
                        {sort !== null && sort.key === column.key ? (sort.desc ? '▼' : '▲') : '↕'}
                      </span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row, index) => {
                const isCurrent = currentRow !== undefined && currentRow !== '' && cellText(row, currentKey) === currentRow;
                return (
                  <tr key={`${cellText(row, primaryKey) ?? ''}#${index}`} data-current={isCurrent}>
                    {columns.map(column => {
                      const isKey = keyColumn !== undefined && keyColumn !== '' && column.key === keyColumn;
                      return (
                        <td
                          key={column.key}
                          className={isKey ? 'contentTableCell contentTableKey' : 'contentTableCell'}
                          data-align={column.align ?? 'left'}
                        >
                          {cellText(row, column.key) ?? ''}
                          {isCurrent && (isKey || (keyColumn === undefined && column.key === primaryKey)) ? (
                            <span className="contentTableCurrent">当前</span>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {hidden > 0 || expanded ? (
        <button
          type="button"
          className="contentTableMore"
          onClick={() => setExpanded(value => !value)}
        >
          {expanded ? '收起' : `展开全部（还有 ${hidden} 行）`}
        </button>
      ) : null}
      {note === undefined || note === '' ? null : <p className="contentNote">{note}</p>}
    </section>
  );
}
