/**
 * 回归侧栏
 *
 * 职责：按模板、组件、用户流程与执行记录分区导航，底部固定全量回归入口。
 * 边界：只发起执行，结果与报告由主区展示。
 */
import { useEffect, useState, type ReactNode } from 'react';

import type { RegressionCatalogView } from '@bgm/contract';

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
  const [catalog, setCatalog] = useState<RegressionCatalogView | null>(null);
  const run = useRegressionRun();
  useEffect(() => {
    let alive = true;
    void loadCatalog()
      .then(next => {
        if (alive) setCatalog(next);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const scenarios = catalog?.scenarios ?? [];
  const countOf = (kind: string): number =>
    scenarios.filter(scene => scene.moduleKind === kind).length;
  const items = [
    { key: 'template', label: '模板', count: countOf('template') },
    { key: 'component', label: '组件', count: countOf('component') },
    { key: 'flow', label: '用户流程', count: countOf('flow') },
    { key: 'history', label: '执行记录', count: 0 }
  ];
  const done = run.progress?.done ?? 0;
  const planned = run.progress?.total ?? catalog?.cases.length ?? 0;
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
          </button>
        ))}
      </nav>
      <div className="regEnd">
        <div className="regEndHead">
          <b>全量回归</b>
          <small>共 {catalog?.cases.length ?? 0} 条用例</small>
        </div>
        <button
          type="button"
          className="regPrimary regFull"
          disabled={run.running || scenarios.length === 0}
          onClick={() => void startFullRun()}
        >
          {run.running ? '全量回归中 · ' + done + '/' + planned : '运行全量回归'}
        </button>
        {run.problem === '' ? null : <p className="regProblem">{run.problem}</p>}
      </div>
    </>
  );
}
