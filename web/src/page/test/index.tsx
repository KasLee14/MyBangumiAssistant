/**
 * 测试页
 *
 * 职责：装配模板工作台、组件工作台与视觉实验室三个视图。
 * 边界：两个工作台只在前端模拟；视觉实验室的判定与步骤由宿主回传。
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import resultSchemas from 'virtual:result-schemas';
import templateSchemas from 'virtual:template-schemas';

import type { ToolResultKind } from '@bgm/contract';

import { PanelIcon } from '../../components/icons/PanelIcon';
import { Segment } from '../../components/segment';
import { TEMPLATE_PREVIEWS } from '../../components/views';
import type { TemplatePreview } from '../../components/views';
import { useActions, useAppSelector, useResponsiveCollapse } from '../../store';
import type { VisualCaseView, VisualCatalogView, VisualRunView } from '../../types/protocol';
import {
  approveVisualBaseline,
  fetchVisualCases,
  fetchVisualProgress,
  forgetVisualCases,
  runVisualRegression
} from '../../utils/api';
import { LabKindList } from './components/lab/LabKindList';
import { LabTemplateList } from './components/lab/LabTemplateList';
import { LabParams } from './components/LabParams';
import { LabWorkbench } from './components/LabWorkbench';
import { TemplateParams } from './components/TemplateParams';
import { TemplateWorkbench } from './components/TemplateWorkbench';
import { TestCaseView } from './components/TestCaseView';
import { TestSidebar } from './components/TestSidebar';
import { LAB_CASES, LAB_VIEWS } from './constants/labViews';
import type { LabCase, LabView } from './types/lab';
import { DEFAULT_OPEN, isBad, sectionsOf, staleCount } from './utils/cases';
import { cloneSample } from './utils/labPayload';

/** 三个视图 */
const TABS = [
  { value: 'template', label: '模板工作台' },
  { value: 'lab', label: '组件工作台' },
  { value: 'visual', label: '视觉实验室' }
];

/** 首屏选中的种类 */
const INITIAL_KIND: ToolResultKind = 'subject_search';

/** 进度轮询间隔 */
const POLL_MS = 700;

/** 取查询串里的视图，非法值回落组件工作台 */
function tabOf(value: string | null): string {
  if (value === 'template') return 'template';
  return value === 'visual' ? 'visual' : 'lab';
}

/** 取查询串里的种类，未登记时回落首屏 */
function kindOf(value: string | null): ToolResultKind {
  const found = LAB_VIEWS.find(item => item.kind === value);
  return found === undefined ? INITIAL_KIND : found.kind;
}

/** 取查询串里的模板，未登记时回落首屏 */
function templateOf(value: string | null): TemplatePreview {
  return TEMPLATE_PREVIEWS.find(item => item.id === value) ?? TEMPLATE_PREVIEWS[0];
}

/** 取查询串里的边界状态，非法值回落正常 */
function caseOf(value: string | null): LabCase {
  const found = LAB_CASES.find(item => item.key === value);
  return found === undefined ? 'default' : found.key;
}

/** 测试页 */
export function TestPage(): ReactNode {
  useResponsiveCollapse();
  const actions = useActions();
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const [params, setParams] = useSearchParams();
  const tab = tabOf(params.get('tab'));
  const kind = kindOf(params.get('kind'));
  const resultSchema = resultSchemas[kind];
  const labCase = caseOf(params.get('case'));
  const labView: LabView | undefined = LAB_VIEWS.find(item => item.kind === kind) ?? LAB_VIEWS[0];
  const template = templateOf(params.get('template'));
  const templateSchema = templateSchemas[template.id];
  const [payload, setPayload] = useState<unknown>(() =>
    labView === undefined ? null : cloneSample(labView.sample)
  );
  const [templateEdit, setTemplateEdit] = useState<{ id: string; value: unknown }>(() => ({
    id: template.id,
    value: cloneSample(template.sample)
  }));
  const templateProps = templateEdit.id === template.id ? templateEdit.value : template.sample;

  const [catalog, setCatalog] = useState<VisualCatalogView | null>(null);
  /** 本次打开页面后的执行结果；不读历史，刷新后为空 */
  const [runs, setRuns] = useState<readonly VisualRunView[]>([]);
  const [running, setRunning] = useState(false);
  const [picked, setPicked] = useState<string | null>(() => params.get('picked'));
  const [problem, setProblem] = useState<string | null>(null);
  /** 展开的分组 */
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  /** 右侧参数面板是否展开 */
  const [panelOpen, setPanelOpen] = useState(true);

  useEffect(() => {
    if (labView === undefined) return;
    setPayload(cloneSample(labView.sample));
  }, [labView]);

  useEffect(() => {
    let alive = true;
    void fetchVisualCases()
      .then(nextCatalog => {
        if (alive) setCatalog(nextCatalog);
      })
      .catch((error: unknown) => {
        if (alive) setProblem(error instanceof Error ? error.message : String(error));
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    let alive = true;
    const tick = (): void => {
      void fetchVisualProgress(true)
        .then(next => {
          if (!alive) return;
          setRuns(next.runs);
          setRunning(next.running);
        })
        .catch(() => {
          /* 单次失败不算错。 */
        });
    };
    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [running]);

  const groups = useMemo(() => catalog?.groups ?? [], [catalog]);
  const sections = useMemo(() => sectionsOf(groups, runs), [groups, runs]);
  const stale = useMemo(() => staleCount(groups, runs), [groups, runs]);
  /** 当前种类的视觉用例；自检用例不属于任何组件，不列进来 */
  const kindCases = useMemo(
    () =>
      groups
        .flatMap(group => group.cases)
        .filter(item => item.kind === kind && item.component !== 'SelfCheck'),
    [groups, kind]
  );
  /** 使用当前模板的结果用例；自检用例不计入 */
  const templateCases = useMemo(
    () =>
      groups
        .flatMap(group => group.cases)
        .filter(item => template.kinds.includes(item.kind) && item.component !== 'SelfCheck'),
    [groups, template]
  );
  const current = useMemo(
    () =>
      picked === null
        ? undefined
        : groups.flatMap(group => group.cases).find(item => item.id === picked),
    [groups, picked]
  );

  useEffect(() => {
    const keys = [...new Set(groups.flatMap(group => group.cases.map(item => item.group)))];
    setOpen(new Set(keys.filter(key => DEFAULT_OPEN.has(key))));
  }, [groups]);

  const refreshCatalog = useCallback(async (): Promise<void> => {
    forgetVisualCases();
    const next = await fetchVisualCases().catch(() => null);
    if (next !== null) setCatalog(next);
  }, []);

  const start = useCallback(
    async (caseIds?: readonly string[]): Promise<void> => {
      if (running) return;
      setRunning(true);
      setProblem(null);
      try {
        const result = await runVisualRegression({
          ...(caseIds === undefined ? {} : { caseIds: [...caseIds] }),
          origin: window.location.origin,
          reset: caseIds === undefined
        });
        setRuns(result.runs);
      } catch (error) {
        setProblem(error instanceof Error ? error.message : String(error));
      } finally {
        setRunning(false);
        await refreshCatalog();
      }
    },
    [running, refreshCatalog]
  );

  const approve = useCallback(
    async (item: VisualCaseView, runId: string): Promise<void> => {
      try {
        const result = await approveVisualBaseline(item.id, runId);
        if (!result.ok) setProblem(result.message ?? '批准失败。');
        else setProblem(null);
      } catch (error) {
        setProblem(error instanceof Error ? error.message : String(error));
      } finally {
        await refreshCatalog();
      }
    },
    [refreshCatalog]
  );

  const toggle = (value: string): void => {
    setOpen(currentOpen => {
      const next = new Set(currentOpen);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  };

  const update = (mutate: (next: URLSearchParams) => void): void => {
    setParams(currentParams => {
      const next = new URLSearchParams(currentParams);
      mutate(next);
      return next;
    });
  };

  const switchTab = (next: string): void => {
    update(p => {
      p.set('tab', next);
      if (next === 'template') p.set('template', template.id);
      else p.delete('template');
    });
  };

  const selectKind = (next: ToolResultKind): void => {
    update(p => {
      p.set('kind', next);
      p.delete('case');
    });
  };

  const selectTemplate = (id: string): void => {
    update(p => {
      p.set('template', id);
    });
  };

  const resetLab = (): void => {
    if (labView === undefined) return;
    setPayload(cloneSample(labView.sample));
    update(p => {
      p.delete('case');
    });
  };

  const resetTemplate = (): void => {
    setTemplateEdit({ id: template.id, value: cloneSample(template.sample) });
  };

  const changeTemplateProps = (next: unknown): void => {
    setTemplateEdit({ id: template.id, value: next });
  };

  const collapsePanel = (): void => {
    setPanelOpen(false);
  };

  const expandPanel = (): void => {
    setPanelOpen(true);
  };

  const runOne = current;
  return (
    <div className="appFrame testFrame" data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
      <aside className="testSide">
        <div className="testSideTop">
          <span className="testSideBrand">测试页</span>
          <button
            type="button"
            className="testIconButton"
            onClick={actions.toggleSidebar}
            title={collapsed ? '展开侧栏' : '收起侧栏'}
            aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
          >
            <PanelIcon />
          </button>
        </div>
        {tab === 'lab' ? (
          <LabKindList views={LAB_VIEWS} current={kind} onSelect={selectKind} />
        ) : tab === 'template' ? (
          <LabTemplateList
            templates={TEMPLATE_PREVIEWS}
            current={template.id}
            onSelect={selectTemplate}
          />
        ) : (
          <TestSidebar
            groups={groups}
            sections={sections}
            picked={picked}
            open={open}
            onToggle={toggle}
            onPick={item => {
              setPicked(item.id);
            }}
            running={running}
            stale={stale}
            onRunAll={() => {
              void start();
            }}
            onRunFailed={() => {
              const failed = groups
                .flatMap(group => group.cases)
                .filter(item => isBad(item, runs))
                .map(item => item.id);
              void start(failed);
            }}
          />
        )}
      </aside>
      <main className="appConversation testMain">
        <div className="testTopbar">
          <Segment items={TABS} value={tab} onChange={switchTab} />
        </div>
        {tab === 'lab' && labView !== undefined ? (
          <div className="testLabBody" data-panel={panelOpen ? 'open' : 'closed'}>
            <LabWorkbench view={labView} payload={payload} state={labCase} />
            {panelOpen ? (
              resultSchema === undefined ? (
                <aside className="testLabSide">
                  <div className="testLabSideBody">结果接口未解析。</div>
                </aside>
              ) : (
                <LabParams
                  schema={resultSchema}
                  payload={payload}
                  state={labCase}
                  cases={kindCases}
                  runs={runs}
                  busy={running}
                  onPayload={setPayload}
                  onState={next => {
                    update(p => {
                      p.set('case', next);
                    });
                  }}
                  onReset={resetLab}
                  onRunCase={id => {
                    void start([id]);
                  }}
                  onRunAll={() => {
                    void start(kindCases.map(item => item.id));
                  }}
                  onRunFailed={() => {
                    const failed = kindCases.filter(item => isBad(item, runs)).map(item => item.id);
                    void start(failed);
                  }}
                  onInspect={id => {
                    setPicked(id);
                    update(p => {
                      p.set('tab', 'visual');
                      p.set('picked', id);
                      p.delete('template');
                    });
                  }}
                  onPreview={item => {
                    update(p => {
                      p.set('kind', item.kind);
                      p.set('case', item.case);
                    });
                  }}
                  onCollapse={collapsePanel}
                />
              )
            ) : (
              <button
                type="button"
                className="testLabRail"
                onClick={expandPanel}
                title="展开参数面板"
              >
                <span>参数</span>
              </button>
            )}
          </div>
        ) : tab === 'template' ? (
          <div className="testLabBody" data-panel={panelOpen ? 'open' : 'closed'}>
            <TemplateWorkbench template={template} props={templateProps} />
            {panelOpen ? (
              templateSchema === undefined ? (
                <aside className="testLabSide">
                  <div className="testLabSideBody">模板接口未解析。</div>
                </aside>
              ) : (
                <TemplateParams
                  schema={templateSchema}
                  props={templateProps}
                  cases={templateCases}
                  runs={runs}
                  busy={running}
                  onProps={changeTemplateProps}
                  onReset={resetTemplate}
                  onRunCase={id => {
                    void start([id]);
                  }}
                  onRunAll={() => {
                    void start(templateCases.map(item => item.id));
                  }}
                  onRunFailed={() => {
                    const failed = templateCases
                      .filter(item => isBad(item, runs))
                      .map(item => item.id);
                    void start(failed);
                  }}
                  onInspect={id => {
                    setPicked(id);
                    update(p => {
                      p.set('tab', 'visual');
                      p.set('picked', id);
                      p.delete('template');
                    });
                  }}
                  onPreview={item => {
                    update(p => {
                      p.set('tab', 'lab');
                      p.set('kind', item.kind);
                      p.set('case', item.case);
                      p.delete('template');
                    });
                  }}
                  onCollapse={collapsePanel}
                />
              )
            ) : (
              <button
                type="button"
                className="testLabRail"
                onClick={expandPanel}
                title="展开参数面板"
              >
                <span>参数</span>
              </button>
            )}
          </div>
        ) : (
          <div className="testContent">
            {problem === null ? null : <p className="testProblem">{problem}</p>}
            {catalog === null && problem === null ? (
              <p className="testEmpty">正在读取视觉用例…</p>
            ) : runOne === undefined ? (
              <p className="testEmpty">从左侧菜单选一条用例。</p>
            ) : (
              <TestCaseView
                item={runOne}
                run={runs.find(run => run.caseId === runOne.id)}
                busy={running}
                onRun={() => {
                  void start([runOne.id]);
                }}
                onApprove={() => {
                  const run = runs.find(candidate => candidate.caseId === runOne.id);
                  if (run !== undefined) void approve(runOne, run.runId);
                }}
              />
            )}
          </div>
        )}
      </main>
      <div className="appCollapseBubbles">
        <button
          type="button"
          className="appCollapseBubble"
          title="展开侧栏"
          onClick={actions.toggleSidebar}
        >
          <PanelIcon />
          <span className="appCollapseText">展开</span>
        </button>
      </div>
    </div>
  );
}
