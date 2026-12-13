/**
 * 回归侧栏
 *
 * 职责：按回归用例与分析报告分区导航，底部固定全量回归入口。
 * 边界：只发起执行，结果与报告由主区展示。
 */
import { useEffect, useState, type ReactNode } from 'react';

import type { RegressionCaseView } from '@bgm/contract';

import { loadCatalog, startFullRun, useRegressionRun } from '../../utils/regressionData';

/** 侧栏属性 */
interface RegressionNavProps {
  /** 当前页面 */
  current: string;
  /** 切页 */
  onNavigate: (suite: string) => void;
}

/** 回归侧栏 */
export function RegressionNav({ current, onNavigate }: RegressionNavProps): ReactNode {
  const [cases, setCases] = useState<readonly RegressionCaseView[]>([]);
  const run = useRegressionRun();
  useEffect(() => {
    let alive = true;
    void loadCatalog()
      .then(next => {
        if (alive) setCases(next.cases);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const countOf = (test: (item: RegressionCaseView) => boolean): number =>
    cases.filter(test).length;
  const total = cases.length;
  const items = [
    {
      key: 'component',
      label: '组件用例',
      count: countOf(item => item.category === 'replay' || item.category === 'live')
    },
    { key: 'mock', label: '模板交互', count: countOf(item => item.category === 'mock') },
    { key: 'flow', label: '用户流程', count: countOf(item => item.category === 'flow') },
    { key: 'matrix', label: '覆盖矩阵', count: 0 },
    { key: 'history', label: '执行记录', count: 0 }
  ];
  const done = run.progress?.done ?? 0;
  const planned = run.progress?.total ?? total;
  return (
    <>
      <nav className="regNav">
        <h4>回归用例</h4>
        {items.slice(0, 3).map(item => (
          <button
            key={item.key}
            type="button"
            className="regNavRow"
            data-active={current === item.key}
            onClick={() => onNavigate(item.key)}
          >
            {item.label}
            <small>{item.count}</small>
          </button>
        ))}
        <h4>分析与报告</h4>
        {items.slice(3).map(item => (
          <button
            key={item.key}
            type="button"
            className="regNavRow"
            data-active={current === item.key}
            onClick={() => onNavigate(item.key)}
          >
            {item.label}
            {item.count === 0 ? null : <small>{item.count}</small>}
          </button>
        ))}
      </nav>
      <div className="regEnd">
        <div className="regEndHead">
          <b>全量回归</b>
          <small>共 {total} 条</small>
        </div>
        <p>
          {total - countOf(item => item.category === 'visual')} 条交互用例 ·{' '}
          {countOf(item => item.category === 'visual')} 条视觉用例
        </p>
        <button
          type="button"
          className="regPrimary regFull"
          disabled={run.running || total === 0}
          onClick={() => void startFullRun()}
        >
          {run.running ? '全量回归中 · ' + done + '/' + planned : '运行全量回归'}
        </button>
        <p className="regEndHint">含真实请求与用户流程，会消耗模型额度。</p>
        {run.problem === '' ? null : <p className="regProblem">{run.problem}</p>}
      </div>
    </>
  );
}
