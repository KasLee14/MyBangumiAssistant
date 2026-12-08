/**
 * 指标验收表
 *
 * 职责：把用例标准与实测值并排画出，标出是否达标。
 * 边界：只渲染宿主算好的行，不在前端聚合。
 */
import type { ReactNode } from 'react';

import type { EvalMetricRowView } from '../../../../types/protocol';

/** 数值格式：毫秒按秒显示，计数原样，缺失给破折号 */
function showValue(key: EvalMetricRowView['key'], value: number | null): string {
  if (value === null) return '—';
  return key.endsWith('Ms') ? `${(value / 1000).toFixed(1)}s` : String(value);
}

/** 标准格式：与实测同单位；没有标准时说明只观测 */
function showLimit(key: EvalMetricRowView['key'], limit: number | null): string {
  return limit === null ? '只观测' : `≤ ${showValue(key, limit)}`;
}

/** 验收表入参 */
interface EvalMetricTableProps {
  /** 宿主算好的行 */
  rows: EvalMetricRowView[];
  /** 还没跑完时把实测列留空 */
  pending: boolean;
}

/** 指标验收表 */
export function EvalMetricTable({ rows, pending }: EvalMetricTableProps): ReactNode {
  return (
    <table className="evalTable">
      <caption className="visuallyHidden">指标验收标准与本次实测</caption>
      <thead>
        <tr>
          <th scope="col">指标</th>
          <th scope="col">标准</th>
          <th scope="col">本次</th>
          <th scope="col">判定</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.key} data-ok={row.ok}>
            <td>{row.label}</td>
            <td>{showLimit(row.key, row.limit)}</td>
            <td className="evalMetricValue">{pending ? '—' : showValue(row.key, row.actual)}</td>
            <td className="evalMetricMark">
              {pending || row.actual === null ? '—' : row.ok ? '✓' : '✗'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
