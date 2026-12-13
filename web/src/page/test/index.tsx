/**
 * 测试页
 *
 * 职责：装配模板工作台、组件工作台与用例弹窗。
 * 边界：预览与请求分开，回归结果由宿主判定。
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import resultSchemas from 'virtual:result-schemas';
import templateSchemas from 'virtual:template-schemas';

import type { ToolResultKind } from '@bgm/contract';

import { PanelIcon } from '../../components/icons/PanelIcon';
import { Segment } from '../../components/segment';
import { TEMPLATE_CASES, TEMPLATE_PREVIEWS } from '../../components/views';
import type { TemplatePreview } from '../../components/views';
import { useActions, useAppSelector, useResponsiveCollapse } from '../../store';
import type {
  VisualCaseView,
  VisualCatalogView,
  VisualRecordSummaryView,
  VisualRecordView,
  VisualRunView
} from '../../types/protocol';
import {
  approveVisualBaseline,
  fetchVisualCases,
  fetchVisualProgress,
  fetchVisualRecord,
  fetchVisualRecords,
  forgetVisualCases,
  runVisualRegression
} from '../../utils/api';
import { CaseDialog } from './components/CaseDialog';
import { LabKindList } from './components/lab/LabKindList';
import { LabTemplateList } from './components/lab/LabTemplateList';
import { LabParams } from './components/LabParams';
import { LabWorkbench } from './components/LabWorkbench';
import { RecordDetail } from './components/records/RecordDetail';
import { RecordList } from './components/records/RecordList';
import { RecordOverview } from './components/records/RecordOverview';
import { Regression } from './components/Regression';
import { RegressionNav } from './components/regression/RegressionNav';
import { TemplateParams } from './components/TemplateParams';
import { TemplateWorkbench } from './components/TemplateWorkbench';
import { LAB_CASES, LAB_VIEWS } from './constants/labViews';
import type { LabCase, LabView } from './types/lab';
import { isBad, staleCount } from './utils/cases';
import { cloneSample } from './utils/labPayload';

/** 工作台视图 */
const TABS = [
  { value: 'template', label: '模板' },
  { value: 'lab', label: '组件' },
  { value: 'regression', label: '回归' },
  { value: 'records', label: '记录' }
];

/** 首屏选中的种类 */
const INITIAL_KIND: ToolResultKind = 'subject_search';

/** 进度轮询间隔 */
const POLL_MS = 700;

/** 取查询串里的视图，非法值回落组件工作台 */
function tabOf(value: string | null): string {
  if (value === 'regression' || value === 'template' || value === 'records') return value;
  return 'lab';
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

/** 取回归页分区，旧链接的参数归到新页面 */
function suiteOf(value: string | null): string {
  const next =
    value === 'replay' || value === 'live' ? 'component' : value === 'coverage' ? 'matrix' : value;
  if (next === 'component' || next === 'mock' || next === 'flow') return next;
  if (next === 'matrix' || next === 'history') return next;
  return 'component';
}

/** 测试页 */
export function TestPage(): ReactNode {
  useResponsiveCollapse();
  const actions = useActions();
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const [params, setParams] = useSearchParams();
  const tab = tabOf(params.get('tab'));
  const suite = suiteOf(params.get('suite'));
  const kind = kindOf(params.get('kind'));
  const resultSchema = resultSchemas[kind];
  const labCase = caseOf(params.get('case'));
  const labView: LabView | undefined = LAB_VIEWS.find(item => item.kind === kind) ?? LAB_VIEWS[0];
  const template = templateOf(params.get('template'));
  const templateSchema = templateSchemas[template.id];
  const templateCaseKey = params.get('templateCase');
  const templateCase = useMemo(
    () =>
      templateCaseKey === null
        ? undefined
        : TEMPLATE_CASES[template.id]?.find(item => item.key === templateCaseKey),
    [template.id, templateCaseKey]
  );
  const templateSample = templateCase?.props ?? template.sample;
  const editKey = `${template.id}:${templateCaseKey ?? ''}`;
  const [source, setSource] = useState('本地样本');
  const [payload, setPayload] = useState<unknown>(() =>
    labView === undefined ? null : cloneSample(labView.sample)
  );
  const [templateEdit, setTemplateEdit] = useState<{ id: string; value: unknown }>(() => ({
    id: editKey,
    value: cloneSample(templateSample)
  }));
  const templateProps = templateEdit.id === editKey ? templateEdit.value : templateSample;

  const [catalog, setCatalog] = useState<VisualCatalogView | null>(null);
  /** 本次打开页面后的执行结果；不读历史，刷新后为空 */
  const [runs, setRuns] = useState<readonly VisualRunView[]>([]);
  const [running, setRunning] = useState(false);
  const [dialogId, setDialogId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** 右侧参数面板是否展开 */
  const [panelOpen, setPanelOpen] = useState(true);
  /** 测试记录清单；只在记录页用 */
  const [recordList, setRecordList] = useState<readonly VisualRecordSummaryView[]>([]);
  /** 当前打开的记录详情 */
  const [record, setRecord] = useState<VisualRecordView | null>(null);
  const recordId = params.get('record');
  const groupKey = params.get('group');

  useEffect(() => {
    if (labView === undefined) return;
    setPayload(cloneSample(labView.sample));
    setSource('本地样本');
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

  /** 重新读记录清单：进记录页与跑完全量时各读一次 */
  const refreshRecords = useCallback(async (): Promise<void> => {
    const next = await fetchVisualRecords().catch(() => null);
    if (next !== null) setRecordList(next.records);
  }, []);

  useEffect(() => {
    if (tab === 'records') void refreshRecords();
  }, [tab, refreshRecords]);

  useEffect(() => {
    if (recordId === null) {
      setRecord(null);
      return;
    }
    let alive = true;
    void fetchVisualRecord(recordId)
      .then(next => {
        if (alive) setRecord(next);
      })
      .catch(() => {
        if (alive) setRecord(null);
      });
    return () => {
      alive = false;
    };
  }, [recordId]);

  useEffect(() => {
    if (tab !== 'records' || recordId !== null) return;
    const first = recordList[0];
    if (first === undefined) return;
    setParams(current => {
      const next = new URLSearchParams(current);
      next.set('record', first.id);
      return next;
    });
  }, [tab, recordId, recordList, setParams]);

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
  /** 全部用例里没通过的条数，给「跑全部用例」用 */
  const stale = useMemo(() => staleCount(groups, runs), [groups, runs]);
  /** 当前种类的视觉用例；自检用例不属于任何组件，不列进来 */
  const kindCases = useMemo(
    () =>
      groups
        .flatMap(group => group.cases)
        .filter(item => item.kind === kind && item.component !== 'SelfCheck'),
    [groups, kind]
  );
  /** 当前模板自己的视觉用例；按 id 前缀认领，宿主那边登记 */
  const templateCases = useMemo(
    () =>
      groups
        .flatMap(group => group.cases)
        .filter(item => item.id.startsWith(`template-${template.id}@`)),
    [groups, template]
  );
  const templateCaseGroups = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of TEMPLATE_CASES[template.id] ?? []) {
      map.set(`template-${template.id}@${item.key}`, item.group);
    }
    return map;
  }, [template]);
  /** 弹窗要展示的用例 */
  const dialogCase = useMemo(
    () =>
      dialogId === null
        ? undefined
        : groups.flatMap(group => group.cases).find(item => item.id === dialogId),
    [groups, dialogId]
  );
  /** 记录页当前打开的分组；URL 里的键不在记录里时回落总览 */
  const activeGroup = useMemo(
    () => record?.summary.groups.find(item => item.key === groupKey) ?? null,
    [record, groupKey]
  );
  /** 用例 ID 到清单项的索引，记录页的「详情」按钮用它判断还能不能开 */
  const caseIndex = useMemo(
    () => new Map(groups.flatMap(group => group.cases).map(item => [item.id, item])),
    [groups]
  );
  /** 清单里还能找到这条用例吗 */
  const findCase = (caseId: string): VisualCaseView | undefined => caseIndex.get(caseId);
  /** 弹窗要展示的结果：优先本次执行，其次记录里的那次 */
  const dialogRun = useMemo(() => {
    if (dialogCase === undefined) return undefined;
    return (
      runs.find(run => run.caseId === dialogCase.id) ??
      record?.cases.find(item => item.caseId === dialogCase.id)?.run
    );
  }, [dialogCase, runs, record]);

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
        if (caseIds === undefined) await refreshRecords();
      }
    },
    [running, refreshCatalog, refreshRecords]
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
      p.delete('templateCase');
    });
  };

  const selectTemplateCase = (key: string): void => {
    update(p => {
      p.set('tab', 'template');
      p.set('template', template.id);
      p.set('templateCase', key);
    });
  };

  const selectRecord = (id: string): void => {
    update(p => {
      p.set('tab', 'records');
      p.set('record', id);
      p.delete('group');
    });
  };

  const selectSuite = (key: string): void => {
    update(p => {
      p.set('suite', key);
      p.delete('target');
    });
  };

  const selectGroup = (key: string): void => {
    update(p => {
      p.set('group', key);
    });
  };

  const backToOverview = (): void => {
    update(p => {
      p.delete('group');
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
    setTemplateEdit({ id: editKey, value: cloneSample(templateSample) });
  };

  const changeTemplateProps = (next: unknown): void => {
    setTemplateEdit({ id: editKey, value: next });
  };

  const collapsePanel = (): void => {
    setPanelOpen(false);
  };

  const expandPanel = (): void => {
    setPanelOpen(true);
  };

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
        <div className="testSideViews">
          <Segment items={TABS} value={tab} onChange={switchTab} size="sm" />
        </div>
        {tab === 'regression' ? (
          <RegressionNav current={suite} onNavigate={selectSuite} />
        ) : tab === 'lab' ? (
          <LabKindList views={LAB_VIEWS} current={kind} onSelect={selectKind} />
        ) : tab === 'records' ? (
          <RecordList records={recordList} current={recordId} onSelect={selectRecord} />
        ) : (
          <LabTemplateList
            templates={TEMPLATE_PREVIEWS}
            current={template.id}
            onSelect={selectTemplate}
          />
        )}
      </aside>
      <main className="appConversation testMain">
        {problem === null ? null : (
          <div className="testNotice">
            <p className="testProblem">{problem}</p>
          </div>
        )}
        {tab === 'regression' ? (
          <Regression suite={suite} target={params.get('target')} onNavigate={selectSuite} />
        ) : tab === 'records' ? (
          <div className="testRecordsBody">
            {record === null ? (
              recordList.length === 0 ? (
                <p className="testRecordsEmpty">
                  还没有测试记录。回到「模板工作台」或「组件工作台」，点「跑全部用例」，跑完就会在这里留一份。
                </p>
              ) : (
                <p className="testRecordsEmpty">正在读记录…</p>
              )
            ) : activeGroup === null ? (
              <RecordOverview record={record} onOpenGroup={selectGroup} />
            ) : (
              <RecordDetail
                record={record}
                group={activeGroup}
                findCase={findCase}
                onBack={backToOverview}
                onOpen={setDialogId}
              />
            )}
          </div>
        ) : tab === 'lab' && labView !== undefined ? (
          <div className="testLabBody" data-panel={panelOpen ? 'open' : 'closed'}>
            <LabWorkbench view={labView} payload={payload} state={labCase} />
            {resultSchema === undefined ? (
              <aside className="testLabSide">
                <div className="testLabSideBody">结果接口未解析。</div>
              </aside>
            ) : (
              <LabParams
                source={source}
                setSource={setSource}
                key={kind}
                kind={kind}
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
                onRunAllCases={() => {
                  void start();
                }}
                allStale={stale}
                onInspect={setDialogId}
                onPreview={item => {
                  update(p => {
                    p.set('kind', item.kind);
                    p.set('case', item.case);
                  });
                }}
                onCollapse={collapsePanel}
              />
            )}
          </div>
        ) : (
          <div className="testLabBody" data-panel={panelOpen ? 'open' : 'closed'}>
            <TemplateWorkbench template={template} props={templateProps} />
            {templateSchema === undefined ? (
              <aside className="testLabSide">
                <div className="testLabSideBody">模板接口未解析。</div>
              </aside>
            ) : (
              <TemplateParams
                template={template.id}
                schema={templateSchema}
                props={templateProps}
                cases={templateCases}
                caseGroups={templateCaseGroups}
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
                onRunAllCases={() => {
                  void start();
                }}
                allStale={stale}
                onInspect={setDialogId}
                onPreview={item => {
                  selectTemplateCase(item.case);
                }}
                onCollapse={collapsePanel}
              />
            )}
          </div>
        )}
        {tab !== 'records' && !panelOpen ? (
          <div className="testPanelBubbles">
            <button
              type="button"
              className="appCollapseBubble"
              title="展开参数面板"
              onClick={expandPanel}
            >
              <PanelIcon />
              <span className="appCollapseText">参数</span>
            </button>
          </div>
        ) : null}
      </main>
      {dialogCase === undefined ? null : (
        <CaseDialog
          item={dialogCase}
          run={dialogRun}
          busy={running}
          onClose={() => {
            setDialogId(null);
          }}
          onRun={() => {
            void start([dialogCase.id]);
          }}
          onApprove={() => {
            if (dialogRun !== undefined) void approve(dialogCase, dialogRun.runId);
          }}
        />
      )}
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
