import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ContentBlock } from '../../components/content';
import { ASSERT_COUNT, CASES, OWNERS, casesOf } from '../../gate/cases';
import type { GateCase, GateContext, GateEvent, GateStatus } from '../../gate/engine';
import { runCase } from '../../gate/engine';
import { GATE_ENV } from '../../gate/env';
import { GateConversation } from './components/GateConversation';
import { GateVariants } from './components/GateVariants';
import { statusLabel } from './constants/labels';
import { targetOf } from './constants/targets';

/**
 * 测试台（`/gate`）：逐条跑、逐条看。
 *
 * 三列：左「测试对象」（12 个组件 + 3 个业务场景）/ 中「预览 + 执行流」/ 右「用例清单」。
 *
 * 页面**自己不藏断言**：用例数据在 `src/gate/cases.ts`，执行内核在 `src/gate/engine.ts`，
 * 渲染与挂载在 `src/gate/env.ts`——命令行跑的与这里跑的是同一批东西。所以这一页只做四件事：
 * 选中、运行、把事件流画出来、按状态过滤。
 *
 * 两处刻意的设计：
 * 1. **快速模式**：默认开。62 条一次跑完约一秒；关掉之后每条断言之间留 160ms，能看见
 *    「正在跑」而不是一口气刷出五行结论——那是给「某条为什么红了」这种时刻准备的。
 * 2. **只看失败**：跑完之后按状态过滤，把红的留在屏幕上。过滤不参与运行，只影响右侧列表。
 * 这页是懒加载路由，所以主包不带它（见 `router/routes.tsx` 与 `tools/verify-dist.mjs`）。
 */

const COMPONENT_OWNERS = OWNERS.filter(owner => owner.group === 'component');
const SCENARIO_OWNERS = OWNERS.filter(owner => owner.group === 'scenario');

/** 打开页面先落在「有用例的那一项」上，别让人先看一屏空态。 */
const INITIAL_OWNER = (OWNERS.find(owner => casesOf(owner.id).length > 0) ?? OWNERS[0])?.id ?? '';

/** 页面上真能跑的条数（总数减去标了 `pageRunnable: false` 的）。不写死数字，改用例时它自己跟着变。 */
const PAGE_RUNNABLE_COUNT = CASES.filter(testCase => testCase.pageRunnable !== false).length;

/**
 * 事实表：把 `GateContext.facts` 原样列出来。
 *
 * 给「没有可视化载荷」的用例（实验室的 reducer、信封的部分条目）一个看得见的东西：断言断言的是
 * 这些数字，那就把它们摆在屏幕上，而不是留一句「它在验数据形状」让人自己去翻代码。
 */
function Facts({ facts }: { facts: Readonly<Record<string, unknown>> }): ReactNode {
  const entries = Object.entries(facts);
  if (entries.length === 0) return null;
  return (
    <dl className="gateFacts">
      {entries.map(([key, value]) => (
        <div className="gateFact" key={key}>
          <dt>{key}</dt>
          <dd>{String(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function GatePage(): ReactNode {
  const [ownerId, setOwnerId] = useState<string>(INITIAL_OWNER);
  const [events, setEvents] = useState<GateEvent[]>([]);
  const [results, setResults] = useState<Record<string, GateStatus>>({});
  /**
   * 每条用例最近一次跑出来的上下文。
   *
   * 页面只靠它做两件事：把「跑之后的会话视图」画出来、把 facts 列成表。断言的结果仍然只在
   * `results` 里——两者分开存，是因为上下文是「演示材料」，不该被当成「结论」。
   */
  const [contexts, setContexts] = useState<Record<string, GateContext>>({});
  const [running, setRunning] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fast, setFast] = useState(true);
  const [onlyFail, setOnlyFail] = useState(false);
  const flowRef = useRef<HTMLDivElement | null>(null);

  const owner = OWNERS.find(candidate => candidate.id === ownerId) ?? OWNERS[0];
  const list = useMemo(() => casesOf(ownerId), [ownerId]);
  /** 页面能跑的：`pageRunnable === false` 的那条（信封第三条）只在命令行里跑。 */
  const runnable = useMemo(() => list.filter(testCase => testCase.pageRunnable !== false), [list]);
  const visible = onlyFail ? list.filter(testCase => results[testCase.id] === 'fail') : list;
  const failed = list.filter(testCase => results[testCase.id] === 'fail').length;
  const done = list.filter(testCase => results[testCase.id] === 'pass' || results[testCase.id] === 'fail').length;
  const selected = list.find(testCase => testCase.id === selectedId) ?? list.find(testCase => testCase.preview !== undefined);

  /** 执行流长了就跟着滚：人盯的是最后一行。 */
  useEffect(() => {
    const node = flowRef.current;
    if (node !== null) node.scrollTop = node.scrollHeight;
  }, [events]);

  /**
   * 跑一条。
   *
   * `resetFlow` 只有单条运行才为真：整组运行把这一组的执行流接在同一条时间线上，
   * 每条开头的「开始：…」就是分隔（清掉的话只能看到最后一条）。
   */
  const runOne = useCallback(async (testCase: GateCase, resetFlow: boolean): Promise<void> => {
    setSelectedId(testCase.id);
    if (resetFlow) setEvents([]);
    setResults(previous => ({ ...previous, [testCase.id]: 'run' }));
    const outcome = await runCase(testCase, GATE_ENV, event => {
      setEvents(previous => [...previous, event]);
    }, fast, context => {
      setContexts(previous => ({ ...previous, [testCase.id]: context }));
    });
    setResults(previous => ({ ...previous, [testCase.id]: outcome }));
  }, [fast]);

  const runSingle = useCallback(async (testCase: GateCase): Promise<void> => {
    if (running !== null) return;
    setRunning(testCase.id);
    try {
      await runOne(testCase, true);
    } finally {
      setRunning(null);
    }
  }, [runOne, running]);

  const runGroup = useCallback(async (): Promise<void> => {
    if (running !== null || runnable.length === 0) return;
    setRunning('group');
    setEvents([]);
    try {
      for (const testCase of runnable) {
        await runOne(testCase, false);
      }
    } finally {
      setRunning(null);
    }
  }, [runOne, runnable, running]);

  return (
    <div className="gateFrame">
      <aside className="gateSide" aria-label="测试对象">
        <div className="gateSideHead">
          <span className="gateSideTitle">组件</span>
          <span className="gateSideCount">{COMPONENT_OWNERS.length}</span>
        </div>
        <nav className="gateList" aria-label="组件">
          {COMPONENT_OWNERS.map(item => (
            <button
              key={item.id}
              type="button"
              className="gateRow"
              data-current={item.id === ownerId}
              aria-current={item.id === ownerId}
              onClick={() => { setOwnerId(item.id); setEvents([]); setSelectedId(null); }}
            >
              <span className="gateRowName">{item.name}</span>
              <span className="gateRowKind">{item.kindName}</span>
            </button>
          ))}
        </nav>

        <div className="gateSideHead">
          <span className="gateSideTitle">业务场景</span>
          <span className="gateSideCount">{SCENARIO_OWNERS.length}</span>
        </div>
        <nav className="gateList" aria-label="业务场景">
          {SCENARIO_OWNERS.map(item => (
            <button
              key={item.id}
              type="button"
              className="gateRow"
              data-current={item.id === ownerId}
              aria-current={item.id === ownerId}
              onClick={() => { setOwnerId(item.id); setEvents([]); setSelectedId(null); }}
            >
              <span className="gateRowName">{item.name}</span>
              <span className="gateRowKind">{item.kindName}</span>
            </button>
          ))}
        </nav>

        <div className="gateSideFoot">
          {CASES.length} 条用例 · {ASSERT_COUNT} 条断言
          <br />
          {`页面上能跑 ${PAGE_RUNNABLE_COUNT} 条（信封第三条要真实挂载，只在 npm run test 里跑）`}
          <br />
          另 8 条要 DOM / 产物 / 进程，见 npm run check:full
        </div>
      </aside>

      <section className="gateStage">
        <div className="gateTop">
          <span className="gateTopCrumb">{`测试台 · ${owner?.name ?? ''}`}</span>
          <span className="gateTopSpacer" />
          <span className="gateTopStat">
            {`${runnable.length} 条可跑 · 已跑 ${done} · 失败 ${failed}`}
          </span>
          <button
            type="button"
            className="gateGhost"
            data-on={fast}
            aria-pressed={fast}
            title={fast ? '当前是快速模式：去掉逐条停顿，只保留真实耗时' : '当前是演示模式：每条断言之间留 160ms，能看见过程'}
            onClick={() => { setFast(value => !value); }}
          >
            快速模式
          </button>
          <button
            type="button"
            className="gateGhost"
            data-on={onlyFail}
            aria-pressed={onlyFail}
            title="只留下跑过并且失败的用例"
            onClick={() => { setOnlyFail(value => !value); }}
          >
            只看失败
          </button>
          <button
            type="button"
            className="gateGhost"
            disabled={running !== null || runnable.length === 0}
            onClick={() => { void runGroup(); }}
          >
            运行本组
          </button>
          <button type="button" className="gateGhost" onClick={() => { setEvents([]); }}>清空</button>
        </div>

        <div className="gateBody">
          <div className="gatePreview">
            {owner?.group === 'component' ? (
              /* 四宫格：同一个 kind 的四种输入并排。与 48 条契约用例共用同一份载荷派生。 */
              <GateVariants
                kind={owner.kindName}
                results={results}
                onRun={caseId => {
                  const target = CASES.find(item => item.id === caseId);
                  if (target !== undefined) void runSingle(target);
                }}
              />
            ) : owner?.id === 'scenario:session' ? (
              selected === undefined ? (
                <div className="gateEmpty">
                  <strong>{owner.name}</strong>
                  <span>左侧选一条用例：这里显示它喂进去的那批条目，跑完切成投影之后的会话。</span>
                </div>
              ) : (
                <GateConversation
                  before={selected.conversation ?? []}
                  after={contexts[selected.id]?.conversation}
                  beforeHint={selected.title}
                  afterHint={contexts[selected.id]?.note ?? selected.title}
                />
              )
            ) : (
              <div className="gatePreviewInner">
                {selected?.preview !== undefined ? (
                  // 预览走真实分发器（`ContentBlock` 自带错误边界），所以这里看到的就是会话里会看到的。
                  <ContentBlock block={selected.preview} />
                ) : null}
                {selected === undefined ? (
                  <div className="gateEmpty">
                    <strong>{owner?.name ?? ''}</strong>
                    <span>这一项还没有用例。清单要一条条确认，不预先编造。</span>
                  </div>
                ) : null}
                {selected === undefined ? null : <Facts facts={contexts[selected.id]?.facts ?? {}} />}
                {selected !== undefined && selected.preview === undefined && contexts[selected.id] === undefined ? (
                  <div className="gateEmpty">
                    <strong>{selected.title}</strong>
                    <span>这一条没有可视化载荷：它验的是数据形状。点右侧跑一条，这里会列出断言读的那几个数字。</span>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <div className="gateFlow" ref={flowRef} aria-live="polite">
            <div className="gateFlowHead">执行流</div>
            {events.length === 0 ? (
              <div className="gateEmpty">
                <span>还没有跑过。点右侧任意一条用例，这里会一条条出现准备、断言与结论。</span>
              </div>
            ) : (
              events.map(event => (
                <div key={event.seq} className="gateEvent" data-phase={event.phase} data-status={event.status}>
                  <span className="gateEventDot" aria-hidden="true" />
                  <span className="gateEventBody">
                    <span className="gateEventLabel">
                      {event.phase === 'assert' && event.status !== 'run'
                        ? (event.status === 'pass' ? '✓ ' : '✗ ')
                        : ''}
                      {event.label}
                    </span>
                    <span className="gateEventDetail">{event.detail}</span>
                  </span>
                  {event.ms > 0 ? <span className="gateEventMs">{`${event.ms} ms`}</span> : null}
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <aside className="gateConfig" aria-label="测试用例">
        <div className="gateConfigHead">
          <span className="gateSideTitle">测试用例</span>
          <span className="gateSideCount">{onlyFail ? `${visible.length} / ${list.length}` : list.length}</span>
        </div>
        {/* 这一组守的是哪个文件。只是导览（不给行号，行号会立刻过期）。 */}
        <p className="gateTarget">{`守：${targetOf(owner)}`}</p>
        <div className="gateCaseList">
          {visible.length === 0 ? (
            <div className="gateEmpty">
              <span>
                {onlyFail
                  ? '没有失败的用例。再跑一遍能确认上一轮的红是不是真的修掉了。'
                  : '这一项还没有用例。清单要一条条确认，不预先编造。'}
              </span>
            </div>
          ) : (
            visible.map(testCase => {
              const status = results[testCase.id];
              const canRun = testCase.pageRunnable !== false;
              return (
                <button
                  key={testCase.id}
                  type="button"
                  className="gateCaseRow"
                  data-status={status ?? 'idle'}
                  aria-current={testCase.id === selected?.id}
                  disabled={running !== null || !canRun}
                  title={canRun ? undefined : testCase.pageSkipReason}
                  onClick={() => { void runSingle(testCase); }}
                >
                  <span className="gateCaseHead">
                    <span className="gateCaseTitle">{testCase.title}</span>
                    <span className="gateBadge" data-status={status ?? 'idle'}>{statusLabel(status, canRun)}</span>
                  </span>
                  <span className="gateCaseIntent">{testCase.intent}</span>
                  <span className="gateCaseMeta">
                    {canRun
                      ? `${testCase.asserts.length} 条断言 · ${testCase.id}`
                      : `${testCase.asserts.length} 条断言 · 命令行（npm run test）· ${testCase.id}`}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
