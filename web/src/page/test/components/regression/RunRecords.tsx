/**
 * 执行记录
 *
 * 职责：按时间倒序列出全量回归批次，给出通过率与去向。
 * 边界：只列已落盘的全量报告；单条与分组执行不留记录。
 */
import type { CSSProperties, ReactNode } from 'react';

import type { RegressionReportSummaryView } from '@bgm/contract';

import { durationText, timeText } from '../../utils/regression';
import { StatusPill } from './parts';

/** 小色条的三段比例 */
function miniBarStyle(report: RegressionReportSummaryView): CSSProperties {
  return {
    '--reg-pass': String(report.passed),
    '--reg-fail': String(report.failed),
    '--reg-blocked': String(report.blocked)
  } as CSSProperties;
}

/** 执行记录属性 */
interface RunRecordsProps {
  /** 批次摘要 */
  reports: readonly RegressionReportSummaryView[];
  /** 是否还在读 */
  loading: boolean;
  /** 打开一份报告 */
  onOpen: (id: string) => void;
}

/** 通过率文案 */
function rateOf(report: RegressionReportSummaryView): string {
  if (!report.total) return '—';
  return ((report.passed / report.total) * 100).toFixed(1) + '%';
}

/** 执行记录 */
export function RunRecords({ reports, loading, onOpen }: RunRecordsProps): ReactNode {
  return (
    <>
      <div className="regTop">
        <h2>执行记录</h2>
        <p className="regSubtle">每次全量回归落一份报告；统计单位是原始执行用例。</p>
      </div>
      {loading ? (
        <p className="regHint">正在读记录…</p>
      ) : reports.length === 0 ? (
        <p className="regEmpty">还没有全量回归报告。跑一次全量回归，报告会留在这里。</p>
      ) : (
        <div className="regTableWrap">
          <table className="regHistory">
            <thead>
              <tr>
                <th>回归批次</th>
                <th>结果</th>
                <th>通过率</th>
                <th>通过 / 原始用例</th>
                <th>失败</th>
                <th>阻塞</th>
                <th>耗时</th>
                <th>报告</th>
              </tr>
            </thead>
            <tbody>
              {reports.map(report => {
                const bad = report.failed > 0 || report.blocked > 0;
                return (
                  <tr key={report.id}>
                    <td data-label="回归批次">
                      <b>{timeText(report.at)}</b>
                      <small>{report.id}</small>
                    </td>
                    <td data-label="结果">
                      <StatusPill status={bad ? 'fail' : 'ok'} />
                    </td>
                    <td data-label="通过率">
                      <b>{rateOf(report)}</b>
                      <span className="regMiniBar" style={miniBarStyle(report)}>
                        {report.passed > 0 ? <i data-status="pass" /> : null}
                        {report.failed > 0 ? <i data-status="fail" /> : null}
                        {report.blocked > 0 ? <i data-status="blocked" /> : null}
                      </span>
                    </td>
                    <td data-label="通过 / 原始用例">
                      {report.passed} / {report.total}
                    </td>
                    <td data-label="失败">{report.failed}</td>
                    <td data-label="阻塞">{report.blocked}</td>
                    <td data-label="耗时">{durationText(report.durationMs)}</td>
                    <td data-label="报告">
                      <button
                        type="button"
                        className="paramBtn paramAccent"
                        onClick={() => onOpen(report.id)}
                      >
                        查看报告
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
