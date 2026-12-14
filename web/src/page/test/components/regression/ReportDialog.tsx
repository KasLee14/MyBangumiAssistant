/**
 * 全量回归报告
 *
 * 职责：一次批次的通过率、五类执行情况与未通过明细。
 * 边界：只读报告快照，不重跑、不改写。
 */
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';

import type {
  RegressionCaseView,
  RegressionCategory,
  RegressionReportView,
  RegressionResultView,
  RegressionStatus
} from '@bgm/contract';

import {
  CATEGORY_TEXT,
  componentName,
  durationText,
  STATUS_TEXT,
  templateName,
  timeText
} from '../../utils/regression';
import { categoryText, Sheet, StatusPill } from './parts';

/** 品类顺序 */
const CATEGORIES: readonly RegressionCategory[] = ['mock', 'replay', 'live', 'flow', 'visual'];

/** 明细筛选 */
type Range = 'issues' | 'fail' | 'blocked' | 'all';

/** 筛选文案 */
const RANGE_TEXT: Readonly<Record<Range, string>> = {
  issues: '未通过',
  fail: '失败',
  blocked: '阻塞',
  all: '全部'
};

/** 报告属性 */
interface ReportDialogProps {
  /** 报告快照 */
  report: RegressionReportView;
  /** 当前用例目录，用来补分组名与示例图 */
  cases: readonly RegressionCaseView[];
  /** 打开一条用例详情 */
  onOpen: (row: RegressionResultView) => void;
  /** 关闭 */
  onClose: () => void;
}

/** 通过率文案 */
function passRate(rows: readonly RegressionResultView[]): string {
  if (!rows.length) return '—';
  return ((rows.filter(row => row.status === 'ok').length / rows.length) * 100).toFixed(1) + '%';
}

/** 一条结果的结论 */
function outcomeOf(rows: readonly RegressionResultView[]): RegressionStatus {
  if (rows.some(row => row.status === 'fail' || row.status === 'blocked')) return 'fail';
  return rows.some(row => row.status === 'ok') ? 'ok' : 'todo';
}

/** 状态条的三段比例 */
function statStyle(rows: readonly RegressionResultView[]): CSSProperties {
  const count = (status: RegressionStatus): number =>
    rows.filter(row => row.status === status).length;
  return {
    '--reg-pass': String(count('ok')),
    '--reg-fail': String(count('fail')),
    '--reg-blocked': String(count('blocked'))
  } as CSSProperties;
}

/** 分组名：优先取当前目录里的中文名 */
function groupNameOf(row: RegressionResultView, cases: readonly RegressionCaseView[]): string {
  const view = cases.find(item => item.id === row.caseId);
  if (view === undefined) return row.groupId;
  return view.scope === 'template' ? templateName(row.groupId) : componentName(row.groupId);
}

/** 全量回归报告弹窗 */
export function ReportDialog({ report, cases, onOpen, onClose }: ReportDialogProps): ReactNode {
  const [mode, setMode] = useState<RegressionCategory | 'all'>('all');
  const problems = report.rows.filter(row => row.status === 'fail' || row.status === 'blocked');
  const [range, setRange] = useState<Range>(problems.length ? 'issues' : 'all');
  const rows = useMemo(
    () =>
      report.rows.filter(row => {
        if (mode !== 'all' && row.category !== mode) return false;
        if (range === 'all') return true;
        if (range === 'issues') return row.status === 'fail' || row.status === 'blocked';
        return row.status === range;
      }),
    [report.rows, mode, range]
  );
  const summary = report.summary;
  const scopes = CATEGORIES.map(category => {
    const group = report.rows.filter(row => row.category === category);
    return {
      category,
      total: group.length,
      passed: group.filter(row => row.status === 'ok').length
    };
  });
  const facts = [
    ['原始用例数', summary.total],
    ['通过', summary.passed],
    ['失败', summary.failed],
    ['阻塞', summary.blocked]
  ] as const;
  return (
    <Sheet
      title={'全量回归报告 · ' + STATUS_TEXT[outcomeOf(report.rows)]}
      meta={
        '批次 ' +
        summary.id +
        ' / ' +
        timeText(summary.at) +
        ' / 耗时 ' +
        durationText(summary.durationMs)
      }
      onClose={onClose}
      footer={
        <>
          <span className="regFootFacts">报告已保存，之后不会再改写</span>
          <span className="regSp" />
          <button type="button" className="paramBtn" onClick={onClose}>
            返回执行记录
          </button>
        </>
      }
    >
      <p className="regSubtle">统计单位为原始执行用例；场景级统计见回归看板。</p>
      <div className="regSummary">
        <div>
          <small>通过率</small>
          <strong>{passRate(report.rows)}</strong>
        </div>
        {facts.map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="regStatBar" style={statStyle(report.rows)}>
        <i data-status="pass" />
        <i data-status="fail" />
        <i data-status="blocked" />
      </div>
      <div className="regScopes">
        {scopes.map(scope => (
          <button
            key={scope.category}
            type="button"
            className="regScope"
            aria-pressed={mode === scope.category}
            disabled={scope.total === 0}
            onClick={() => {
              setMode(current => (current === scope.category ? 'all' : scope.category));
              setRange('all');
            }}
          >
            {CATEGORY_TEXT[scope.category]}
            <span>
              {scope.passed} / {scope.total}
            </span>
          </button>
        ))}
      </div>
      <div className="regSectionHead">
        <h3>用例明细</h3>
        <span className="regSp" />
        <div className="regTabs">
          {(Object.keys(RANGE_TEXT) as Range[]).map(key => (
            <button
              key={key}
              type="button"
              className="paramBtn"
              aria-pressed={range === key}
              onClick={() => setRange(key)}
            >
              {RANGE_TEXT[key]}
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="regHint">此范围没有匹配的用例。</p>
      ) : (
        <ul className="regResults">
          {rows.map(row => (
            <li key={row.caseId} className="regResult">
              <StatusPill status={row.status} />
              <div className="regResultBody">
                <b>
                  {row.category === 'visual'
                    ? row.label
                    : groupNameOf(row, cases) + ' · ' + row.label}
                </b>
                <small>
                  {categoryText(row.category)}
                  {row.message === undefined ? '' : '　' + row.message}
                </small>
              </div>
              <button type="button" className="paramBtn" onClick={() => onOpen(row)}>
                详情
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
