/**
 * 回归场景看板
 *
 * 职责：按模块分组列出场景卡，做场景级筛选、统计与批量执行。
 * 边界：只渲染传入的场景与状态；执行由页面发起。
 */
import { useMemo, useState, type ReactNode } from 'react';

import type { RegressionCheckView, RegressionScenarioView, RegressionStatus } from '@bgm/contract';

import { sceneUrlOf } from '../../../../utils/api';
import {
  checkKindsText,
  countScenes,
  failingCount,
  scenarioGroups,
  sceneMatches,
  sourcesSummary,
  sourcesText,
  STATUS_TEXT,
  type RegressionSuite
} from '../../utils/regression';
import { Bars, RatioStrip, StatusDot } from './parts';

/** 页面标题 */
const SUITES: Readonly<Record<RegressionSuite, string>> = {
  template: '模板',
  component: '组件',
  flow: '用户流程'
};

/** 场景卡示例图 */
function SceneThumb({ scene }: { scene: RegressionScenarioView }): ReactNode {
  const [broken, setBroken] = useState(false);
  if (scene.sceneCaseId === undefined || broken) {
    return <span className="regSceneMissing">无截图</span>;
  }
  return (
    <img
      src={sceneUrlOf(scene.sceneCaseId)}
      alt={scene.label + ' 场景示例'}
      onError={() => setBroken(true)}
    />
  );
}

/** 状态筛选 */
type Filter = RegressionStatus | 'all';

/** 来源筛选 */
type Source = 'all' | 'replay' | 'live';

/** 面板属性 */
interface CaseBoardProps {
  /** 页面 */
  suite: RegressionSuite;
  /** 当前页面场景 */
  scenarios: readonly RegressionScenarioView[];
  /** 是否正在执行 */
  busy: boolean;
  /** 取场景状态 */
  statusOf: (scene: RegressionScenarioView) => RegressionStatus;
  /** 打开详情 */
  onOpen: (scene: RegressionScenarioView) => void;
  /** 执行一组检查项 */
  onRun: (checks: readonly RegressionCheckView[]) => void;
}

/** 场景看板 */
export function CaseBoard({
  suite,
  scenarios,
  busy,
  statusOf,
  onOpen,
  onRun
}: CaseBoardProps): ReactNode {
  const [filter, setFilter] = useState<Filter>('all');
  const [source, setSource] = useState<Source>('all');
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<string | null>(null);
  const all = useMemo(
    () =>
      scenarios.filter(scene => {
        if (scene.moduleKind !== suite) return false;
        if (suite === 'component' && source !== 'all' && !scene.sources.includes(source))
          return false;
        return true;
      }),
    [scenarios, suite, source]
  );
  const groups = useMemo(() => scenarioGroups(all, suite), [all, suite]);
  const matched = useMemo(
    () =>
      all.filter(
        scene => (filter === 'all' || statusOf(scene) === filter) && sceneMatches(scene, query)
      ),
    [all, filter, query, statusOf]
  );
  const visible = useMemo(
    () =>
      groups
        .map(group => ({
          ...group,
          scenarios: group.scenarios.filter(scene => matched.includes(scene))
        }))
        .filter(group => group.scenarios.length > 0),
    [groups, matched]
  );
  const counts = countScenes(all, statusOf);
  const openKey = collapsed;
  return (
    <>
      <div className="testRecordHead regHead">
        <h3>{SUITES[suite]}</h3>
        <span className="testRecordFacts">
          <span>
            共 <b>{counts.all}</b> 个场景
          </span>
          <span className="testRecordPass">{counts.ok} 通过</span>
          <span className="testRecordFail">{counts.fail} 失败</span>
          {counts.blocked > 0 ? <span className="regBlocked">{counts.blocked} 阻塞</span> : null}
        </span>
      </div>
      <RatioStrip statuses={all.map(scene => statusOf(scene))} />
      <div className="regFilterLine">
        <div className="testCaseFilters">
          {FILTERS.map(key => (
            <button
              key={key}
              type="button"
              className="paramBtn"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {key === 'all' ? '全部 ' + counts.all : STATUS_TEXT[key] + ' ' + counts[key]}
            </button>
          ))}
        </div>
        <span className="regSp" />
        {suite === 'component' ? (
          <div className="regTabs">
            {SOURCES.map(item => (
              <button
                key={item.key}
                type="button"
                className="paramBtn"
                aria-pressed={source === item.key}
                onClick={() => setSource(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
        <input
          type="search"
          className="paramInput"
          placeholder="搜索名称或标识"
          aria-label="搜索场景"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      </div>
      {visible.length === 0 ? (
        <p className="regEmpty">
          暂无符合条件的场景。
          <button
            type="button"
            className="paramBtn"
            onClick={() => {
              setFilter('all');
              setQuery('');
            }}
          >
            查看全部
          </button>
        </p>
      ) : (
        visible.map(group => {
          const groupCounts = countScenes(group.scenarios, statusOf);
          const failing = failingCount(group.scenarios, statusOf);
          const open = openKey === group.key;
          return (
            <section key={group.key} className="regGroup" data-open={open}>
              <button
                type="button"
                className="testRecordGroup regGroupHead"
                data-bad={failing > 0}
                data-active={open}
                aria-expanded={open}
                onClick={() => setCollapsed(open ? null : group.key)}
              >
                <span className="testRecordGroupName">
                  <strong>{group.name}</strong>
                  <span>{group.sub}</span>
                </span>
                <Bars statuses={group.scenarios.map(scene => statusOf(scene))} />
                <span className="testRecordGroupCounts">
                  <span>{groupCounts.all} 个场景</span>
                  <span className={failing > 0 ? 'testRecordFail' : ''}>
                    {failing > 0
                      ? failing + ' 未通过'
                      : groupCounts.todo > 0
                        ? groupCounts.todo + ' 未运行'
                        : '全部通过'}
                  </span>
                </span>
                <span className="testRecordGo">{open ? '收起' : '展开'}</span>
              </button>
              {open ? (
                <>
                  <div className="regSceneTools">
                    <span className="regSubtle">
                      {groupCounts.all} 个场景 ·{' '}
                      {sourcesSummary([
                        ...new Set(group.scenarios.flatMap(scene => scene.sources))
                      ])}
                    </span>
                    <span className="regSp" />
                    <button
                      type="button"
                      className="paramBtn"
                      disabled={busy}
                      onClick={() => onRun(group.scenarios.flatMap(scene => scene.checks))}
                    >
                      运行本组
                    </button>
                  </div>
                  <div className="regGallery">
                    {group.scenarios.map(scene => {
                      const status = statusOf(scene);
                      return (
                        <article key={scene.id} className="regScene">
                          <button
                            type="button"
                            className="regShot"
                            title="查看详情"
                            onClick={() => onOpen(scene)}
                          >
                            <SceneThumb scene={scene} />
                          </button>
                          <div className="regSceneTitle">
                            <strong>{scene.label}</strong>
                            <span className="regSp" />
                            <span className="regState" data-status={status}>
                              <StatusDot status={status} />
                              {STATUS_TEXT[status]}
                            </span>
                          </div>
                          <div className="regSceneFoot">
                            <span className="regSubtle">
                              {checkKindsText(scene) || sourcesText(scene.sources)}
                            </span>
                            <span className="regSp" />
                            <button
                              type="button"
                              className="paramBtn"
                              onClick={() => onOpen(scene)}
                            >
                              详情
                            </button>
                            <button
                              type="button"
                              className="paramBtn paramAccent"
                              disabled={busy}
                              onClick={() => onRun(scene.checks)}
                            >
                              {status === 'todo' ? '运行' : '重跑'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              ) : null}
            </section>
          );
        })
      )}
    </>
  );
}

/** 状态筛选顺序 */
const FILTERS: readonly Filter[] = ['all', 'ok', 'fail', 'blocked', 'todo'];

/** 来源筛选 */
const SOURCES: readonly { key: Source; label: string }[] = [
  { key: 'all', label: '全部来源' },
  { key: 'replay', label: '样本回放' },
  { key: 'live', label: '真实请求' }
];
