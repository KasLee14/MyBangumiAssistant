/**
 * 回归用例面板
 *
 * 职责：按业务组件、模板或用户流程分组列出场景卡，支持筛选与批量执行。
 * 边界：只渲染传入的用例与状态；执行由页面发起。
 */
import { useMemo, useState, type ReactNode } from 'react';

import type { RegressionCaseView, RegressionStatus } from '@bgm/contract';

import { sceneUrlOf } from '../../../../utils/api';
import {
  caseTitle,
  CATEGORY_TEXT,
  componentGroups,
  failingCount,
  flowGroups,
  mockGroups,
  STATUS_TEXT,
  type CaseGroupView
} from '../../utils/regression';
import { Bars, StatusDot } from './parts';

/** 页面标题与说明 */
const SUITES = {
  component: { title: '组件用例', hint: '按业务组件聚合；样本回放验业务规则，真实请求核对上游。' },
  mock: { title: '模板交互', hint: '按模板聚合；验证点击、键盘操作、链接跳转与状态恢复。' },
  flow: { title: '用户流程', hint: '跨组件业务路径；每条使用独立会话，会调用当前模型。' }
} as const;

/** 状态筛选 */
type Filter = RegressionStatus | 'all';

/** 来源筛选 */
type Source = 'all' | 'replay' | 'live';

/** 面板属性 */
interface CaseBoardProps {
  /** 页面 */
  suite: keyof typeof SUITES;
  /** 当前页面用例 */
  cases: readonly RegressionCaseView[];
  /** 只看这个业务组件或模板 */
  focus?: string | null;
  /** 是否正在执行 */
  busy: boolean;
  /** 取用例状态 */
  statusOf: (view: RegressionCaseView) => RegressionStatus;
  /** 打开详情 */
  onOpen: (view: RegressionCaseView) => void;
  /** 执行一组用例 */
  onRun: (views: readonly RegressionCaseView[]) => void;
}

/** 按页面聚合 */
function groupsOf(
  suite: keyof typeof SUITES,
  cases: readonly RegressionCaseView[]
): CaseGroupView[] {
  if (suite === 'component') return componentGroups(cases);
  if (suite === 'mock') return mockGroups(cases);
  return flowGroups(cases);
}

/** 用例面板 */
export function CaseBoard({
  suite,
  cases,
  focus = null,
  busy,
  statusOf,
  onOpen,
  onRun
}: CaseBoardProps): ReactNode {
  const [filter, setFilter] = useState<Filter>('all');
  const [source, setSource] = useState<Source>('all');
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<string | null>(null);
  const scoped = useMemo(
    () => (focus === null ? cases : cases.filter(item => item.groupId === focus)),
    [cases, focus]
  );
  const groups = useMemo(() => groupsOf(suite, scoped), [suite, scoped]);
  const all = useMemo(
    () =>
      scoped.filter(item => {
        if (suite === 'component' && source !== 'all' && item.category !== source) return false;
        return true;
      }),
    [scoped, suite, source]
  );
  const matched = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return all.filter(item => {
      if (filter !== 'all' && statusOf(item) !== filter) return false;
      if (!needle) return true;
      return [item.label, item.groupId, item.note].some(text =>
        text.toLowerCase().includes(needle)
      );
    });
  }, [all, filter, query, statusOf]);
  const visible = useMemo(
    () =>
      groups
        .map(group => ({ ...group, cases: group.cases.filter(item => matched.includes(item)) }))
        .filter(group => group.cases.length > 0),
    [groups, matched]
  );
  const failed = all.filter(item => {
    const status = statusOf(item);
    return status === 'fail' || status === 'blocked';
  });
  const counts = FILTERS.map(key => ({
    key,
    count: key === 'all' ? all.length : all.filter(item => statusOf(item) === key).length
  }));
  const openKey = visible[0] === undefined ? null : (collapsed ?? visible[0].key);
  return (
    <>
      <div className="testRecordHead regHead">
        <h3>{SUITES[suite].title}</h3>
        <span className="testRecordFacts">
          <span>
            共 <b>{all.length}</b> 条
          </span>
          <span className="testRecordPass">
            {all.filter(item => statusOf(item) === 'ok').length} 通过
          </span>
          <span className="testRecordFail">
            {all.filter(item => statusOf(item) === 'fail').length} 失败
          </span>
          {all.filter(item => statusOf(item) === 'blocked').length > 0 ? (
            <span className="regBlocked">
              {all.filter(item => statusOf(item) === 'blocked').length} 阻塞
            </span>
          ) : null}
        </span>
        <span className="regSp" />
        <div className="testCaseDock regDock">
          <button
            type="button"
            className="testCaseDockAction"
            disabled={busy || failed.length === 0}
            onClick={() => onRun(failed)}
          >
            仅跑未通过 · {failed.length}
          </button>
          <button
            type="button"
            className="testCaseDockPrimary"
            disabled={busy || matched.length === 0}
            onClick={() => onRun(matched)}
          >
            {busy ? '执行中…' : '运行当前列表'}
          </button>
        </div>
      </div>
      <p className="regHint">{SUITES[suite].hint}</p>
      <p className="regHint">
        状态取最近一次执行或最近一份全量报告，历史通过不代表本次变更已验证。
      </p>
      {focus === null ? null : (
        <p className="regHint">仅看 {groups[0]?.name ?? focus}，点左侧导航回到全部。</p>
      )}
      <Bars statuses={all.map(item => statusOf(item))} />
      <div className="regFilterLine">
        <div className="testCaseFilters">
          {counts.map(item => (
            <button
              key={item.key}
              type="button"
              className="paramBtn"
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
            >
              {item.key === 'all' ? '全部' : STATUS_TEXT[item.key]} {item.count}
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
          aria-label="搜索用例"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      </div>
      {visible.length === 0 ? (
        <p className="regEmpty">
          暂无符合条件的用例。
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
          const failing = failingCount(group.cases, statusOf);
          const pending = group.cases.filter(item => statusOf(item) === 'todo').length;
          return (
            <section key={group.key} className="regGroup" data-open={openKey === group.key}>
              <button
                type="button"
                className="testRecordGroup regGroupHead"
                data-bad={failing > 0}
                data-active={openKey === group.key}
                aria-expanded={openKey === group.key}
                onClick={() => setCollapsed(openKey === group.key ? '' : group.key)}
              >
                <span className="testRecordGroupName">
                  <strong>{group.name}</strong>
                  <span>{group.sub}</span>
                </span>
                <Bars statuses={group.cases.map(item => statusOf(item))} />
                <span className="testRecordGroupCounts">
                  <span>{group.cases.length} 条</span>
                  <span className={failing > 0 ? 'testRecordFail' : ''}>
                    {failing > 0
                      ? failing + ' 未通过'
                      : pending > 0
                        ? pending + ' 未运行'
                        : '全部通过'}
                  </span>
                </span>
                <span className="testRecordGo">{openKey === group.key ? '收起' : '展开'}</span>
              </button>
              {openKey === group.key ? (
                <>
                  <div className="regSceneTools">
                    <span className="regSubtle">
                      {suite === 'component'
                        ? '样本回放 ' +
                          group.cases.filter(item => item.category === 'replay').length +
                          '　真实请求 ' +
                          group.cases.filter(item => item.category === 'live').length
                        : '共 ' + group.cases.length + ' 条'}
                    </span>
                    <span className="regSp" />
                    <button
                      type="button"
                      className="paramBtn"
                      disabled={busy}
                      onClick={() => onRun(group.cases)}
                    >
                      运行本组
                    </button>
                  </div>
                  <div className="regGallery">
                    {group.cases.map(item => {
                      const status = statusOf(item);
                      return (
                        <article key={item.id} className="regScene">
                          <button
                            type="button"
                            className="regShot"
                            title="查看详情"
                            onClick={() => onOpen(item)}
                          >
                            {item.hasScene ? (
                              <img src={sceneUrlOf(item.id)} alt={item.label + ' 场景示例'} />
                            ) : (
                              <span className="regSceneMissing">无截图</span>
                            )}
                          </button>
                          <div className="regSceneTitle">
                            <strong>{caseTitle(item)}</strong>
                            <span className="regSp" />
                            <span className="regState" data-status={status}>
                              <StatusDot status={status} />
                              {STATUS_TEXT[status]}
                            </span>
                          </div>
                          <div className="regSceneFoot">
                            <span className="regSubtle">{CATEGORY_TEXT[item.category]}</span>
                            <span className="regSp" />
                            <button type="button" className="paramBtn" onClick={() => onOpen(item)}>
                              详情
                            </button>
                            <button
                              type="button"
                              className="paramBtn paramAccent"
                              disabled={busy}
                              onClick={() => onRun([item])}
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
