/**
 * 覆盖矩阵
 *
 * 职责：按业务组件与模板统计各类用例的登记数量，并定位空项。
 * 边界：只统计登记数量，不用历史通过代替本次验证。
 */
import { useMemo, useState, type ReactNode } from 'react';

import type { RegressionCaseView, RegressionStatus } from '@bgm/contract';

import profile from '../../../../../../regression.profile.json';
import { PREVIEW_VIEWS, TEMPLATE_PREVIEWS } from '../../../../components/views';
import { caseTitle, CATEGORY_TEXT, STATUS_TEXT } from '../../utils/regression';
import { Sheet, StatusPill } from './parts';

/** 矩阵维度 */
type Scope = 'component' | 'template';

/** 一列 */
interface Column {
  /** 列键 */
  key: string;
  /** 列名 */
  label: string;
  /** 取这一格的用例 */
  of: (row: string) => RegressionCaseView[];
}

/** 一行 */
interface Row {
  /** 行键 */
  key: string;
  /** 行名 */
  name: string;
  /** 行内各格 */
  cells: readonly RegressionCaseView[][];
}

/** 流程与业务组件的关联 */
const FLOWS: Readonly<Record<string, readonly string[]>> = profile.flows;

/** 业务组件维度 */
function componentRows(cases: readonly RegressionCaseView[]): { rows: Row[]; columns: Column[] } {
  const columns: Column[] = [
    {
      key: 'replay',
      label: CATEGORY_TEXT.replay,
      of: kind => cases.filter(item => item.category === 'replay' && item.groupId === kind)
    },
    {
      key: 'live',
      label: CATEGORY_TEXT.live,
      of: kind => cases.filter(item => item.category === 'live' && item.groupId === kind)
    },
    {
      key: 'visual',
      label: CATEGORY_TEXT.visual,
      of: kind =>
        cases.filter(
          item => item.category === 'visual' && item.scope === 'component' && item.groupId === kind
        )
    },
    {
      key: 'flow',
      label: CATEGORY_TEXT.flow,
      of: kind => {
        const ids = Object.entries(FLOWS)
          .filter(([, kinds]) => kinds.includes(kind))
          .map(([id]) => id);
        return cases.filter(item => item.category === 'flow' && ids.includes(item.id));
      }
    }
  ];
  const rows = PREVIEW_VIEWS.map(view => ({
    key: view.kind,
    name: view.name,
    cells: columns.map(column => column.of(view.kind))
  }));
  return { rows, columns };
}

/** 模板维度 */
function templateRows(cases: readonly RegressionCaseView[]): { rows: Row[]; columns: Column[] } {
  const columns: Column[] = [
    {
      key: 'visual',
      label: CATEGORY_TEXT.visual,
      of: id =>
        cases.filter(
          item => item.category === 'visual' && item.scope === 'template' && item.groupId === id
        )
    },
    {
      key: 'mock',
      label: CATEGORY_TEXT.mock,
      of: id => cases.filter(item => item.category === 'mock' && item.groupId === id)
    }
  ];
  const rows = TEMPLATE_PREVIEWS.map(view => ({
    key: view.id,
    name: view.name,
    cells: columns.map(column => column.of(view.id))
  }));
  return { rows, columns };
}

/** 覆盖矩阵属性 */
interface CoverageMatrixProps {
  /** 全部用例 */
  cases: readonly RegressionCaseView[];
  /** 取用例状态 */
  statusOf: (view: RegressionCaseView) => RegressionStatus;
  /** 打开用例详情 */
  onOpen: (view: RegressionCaseView) => void;
}

/** 覆盖矩阵 */
export function CoverageMatrix({ cases, statusOf, onOpen }: CoverageMatrixProps): ReactNode {
  const [scope, setScope] = useState<Scope>('component');
  const [gapsOnly, setGapsOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<{
    name: string;
    column: string;
    cases: RegressionCaseView[];
  } | null>(null);
  const table = useMemo(
    () => (scope === 'component' ? componentRows(cases) : templateRows(cases)),
    [cases, scope]
  );
  const gaps = table.rows.filter(row => row.cells.some(cell => cell.length === 0));
  const needle = query.trim().toLowerCase();
  const shown = (gapsOnly ? gaps : table.rows).filter(row =>
    (row.name + row.key).toLowerCase().includes(needle)
  );
  return (
    <>
      <div className="regTop">
        <h2>覆盖矩阵</h2>
        <span>
          {table.rows.length} 个对象 · {gaps.length} 个存在空项
        </span>
      </div>
      <div className="regTools">
        <div className="regTabs">
          <button
            type="button"
            className="paramBtn"
            aria-pressed={scope === 'component'}
            onClick={() => {
              setScope('component');
              setQuery('');
            }}
          >
            业务组件
          </button>
          <button
            type="button"
            className="paramBtn"
            aria-pressed={scope === 'template'}
            onClick={() => {
              setScope('template');
              setQuery('');
            }}
          >
            模板
          </button>
        </div>
        <button
          type="button"
          className="paramBtn"
          aria-pressed={gapsOnly}
          onClick={() => setGapsOnly(value => !value)}
        >
          仅看空项所在行
        </button>
        <span className="regSp" />
        <input
          type="search"
          className="paramInput"
          placeholder="搜索名称或标识"
          aria-label="搜索矩阵对象"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      </div>
      <p className="regHint">按登记数量统计，点击数量查看用例。空项表示尚未关联该类用例。</p>
      {shown.length === 0 ? (
        <p className="regHint">没有匹配的对象。</p>
      ) : (
        <div className="regTableWrap">
          <table className="regMatrix">
            <thead>
              <tr>
                <th>{scope === 'component' ? '业务组件' : '模板'}</th>
                {table.columns.map(column => (
                  <th key={column.key}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map(row => (
                <tr key={row.key}>
                  <td>
                    <b>{row.name}</b>
                    <small>{row.key}</small>
                  </td>
                  {row.cells.map((cell, index) => (
                    <td key={table.columns[index]?.key}>
                      {cell.length === 0 ? (
                        <span className="regMissing">未登记</span>
                      ) : (
                        <button
                          type="button"
                          className="regCell"
                          onClick={() =>
                            setPicked({
                              name: row.name,
                              column: table.columns[index]?.label ?? '',
                              cases: cell
                            })
                          }
                        >
                          {cell.length} 条
                        </button>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {picked === null ? null : (
        <Sheet
          title={picked.name + ' · ' + picked.column}
          meta="覆盖矩阵"
          narrow
          onClose={() => setPicked(null)}
        >
          <ul className="regPickList">
            {picked.cases.map(item => (
              <li key={item.id}>
                <button
                  type="button"
                  className="regPickRow"
                  onClick={() => {
                    setPicked(null);
                    onOpen(item);
                  }}
                >
                  <span className="regPickName">{caseTitle(item)}</span>
                  <span className="regSubtle">
                    {CATEGORY_TEXT[item.category]} / {item.id}
                  </span>
                  <StatusPill status={statusOf(item)} />
                </button>
              </li>
            ))}
          </ul>
          <p className="regHint">{STATUS_TEXT.todo}表示这次打开后还没有结果，不代表缺口。</p>
        </Sheet>
      )}
    </>
  );
}
