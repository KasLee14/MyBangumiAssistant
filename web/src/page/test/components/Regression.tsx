/**
 * 回归工作台
 *
 * 职责：装配场景看板、执行记录与报告弹窗，发起检查项执行并刷新状态。
 * 边界：结果与报告都由宿主给出；页面只展示与触发。
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type {
  RegressionCatalogView,
  RegressionCheckResultView,
  RegressionCheckView,
  RegressionReportSummaryView,
  RegressionReportView,
  RegressionResultView,
  RegressionScenarioView,
  RegressionStatus
} from '@bgm/contract';

import { approveVisualBaseline } from '../../../utils/api';
import { archiveResultOf, resultOfCheck, sceneStatusOf } from '../utils/regression';
import {
  loadCatalog,
  loadReport,
  loadReports,
  loadResults,
  mergeResults,
  runChecks,
  startFullRun,
  useRegressionRun
} from '../utils/regressionData';
import { CaseBoard } from './regression/CaseBoard';
import { CaseDetail } from './regression/CaseDetail';
import { ReportDialog } from './regression/ReportDialog';
import { RunRecords } from './regression/RunRecords';

/** 详情状态 */
interface DetailState {
  /** 当前场景 */
  scene: RegressionScenarioView;
  /** 从报告打开时带上那次快照 */
  archive: RegressionResultView | null;
}

/** 回归工作台属性 */
interface RegressionProps {
  /** 当前页面 */
  suite: string;
  /** 切页 */
  onNavigate: (suite: string) => void;
}

/** 报告行对应的场景；目录里没有时按报告行兜底 */
function sceneOfRow(
  row: RegressionResultView,
  scenarios: readonly RegressionScenarioView[]
): RegressionScenarioView {
  const found = scenarios.find(scene => scene.checks.some(check => check.caseId === row.caseId));
  if (found !== undefined) return found;
  return {
    id: 'archive:' + row.caseId,
    moduleId: 'archive',
    moduleKind: row.category === 'flow' ? 'flow' : 'component',
    moduleKey: row.groupId,
    label: row.label,
    note: '这条用例已不在当前清单里，只保留那次执行的结论。',
    sources: ['sample'],
    checks: [
      {
        id: row.caseId + '#archive',
        kind: 'interaction',
        title: row.label,
        source: 'sample',
        caseId: row.caseId,
        steps: []
      }
    ],
    args: {}
  };
}

/** 归档行的整体状态 */
function archiveStatus(row: RegressionResultView): RegressionStatus {
  return row.status;
}

/** 回归工作台 */
export function Regression({ suite, onNavigate }: RegressionProps): ReactNode {
  const run = useRegressionRun();
  const [catalog, setCatalog] = useState<RegressionCatalogView | null>(null);
  const [stored, setStored] = useState<readonly RegressionCheckResultView[]>([]);
  const [live, setLive] = useState<ReadonlyMap<string, RegressionCheckResultView>>(() => new Map());
  const [reports, setReports] = useState<readonly RegressionReportSummaryView[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingReports, setLoadingReports] = useState(true);
  const [problem, setProblem] = useState('');
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [report, setReport] = useState<RegressionReportView | null>(null);
  const [runningChecks, setRunningChecks] = useState<ReadonlySet<string>>(() => new Set());
  const finished = useRef(0);

  /** 重新读目录、检查项结果与批次报告 */
  const reload = useCallback(async (): Promise<void> => {
    const [nextCatalog, results, list] = await Promise.all([
      loadCatalog(),
      loadResults(),
      loadReports()
    ]);
    setCatalog(nextCatalog);
    setStored(results.results);
    setReports(list.reports);
    setLoadingReports(false);
  }, []);

  useEffect(() => {
    void reload().catch((error: unknown) => {
      setProblem(error instanceof Error ? error.message : String(error));
      setLoadingReports(false);
    });
  }, [reload]);

  useEffect(() => {
    if (run.finishedAt === 0 || run.finishedAt === finished.current) return;
    finished.current = run.finishedAt;
    void reload()
      .then(async () => {
        onNavigate('history');
        const list = await loadReports();
        const newest = list.reports[0];
        if (newest !== undefined) setReport(await loadReport(newest.id));
      })
      .catch(() => undefined);
  }, [run.finishedAt, reload, onNavigate]);

  const statusOf = useCallback(
    (scene: RegressionScenarioView): RegressionStatus => sceneStatusOf(scene, live, stored),
    [live, stored]
  );

  const resultOf = useCallback(
    (check: RegressionCheckView): RegressionCheckResultView | undefined =>
      resultOfCheck(check, live, stored),
    [live, stored]
  );

  /** 执行一组检查项，完成后合并本次结果并刷新持久化结果 */
  const execute = useCallback(
    async (checks: readonly RegressionCheckView[]): Promise<void> => {
      if (checks.length === 0 || busy) return;
      setBusy(true);
      setProblem('');
      setRunningChecks(new Set(checks.map(check => check.id)));
      try {
        const result = await runChecks(checks.map(check => check.id));
        setLive(previous => mergeResults(previous, result.results));
        const next = await loadResults();
        setStored(next.results);
      } catch (error) {
        setProblem(error instanceof Error ? error.message : String(error));
      } finally {
        setRunningChecks(new Set());
        setBusy(false);
      }
    },
    [busy]
  );

  /** 批准一次视觉结果为基线 */
  const approve = useCallback(
    async (
      check: RegressionCheckView,
      runId: string
    ): Promise<{ ok: boolean; message?: string }> => {
      try {
        const result = await approveVisualBaseline(check.caseId, runId);
        if (!result.ok) return { ok: false, message: result.message ?? '批准失败。' };
        setProblem('');
        const next = await loadResults();
        setStored(next.results);
        return { ok: true };
      } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : String(error) };
      }
    },
    []
  );

  const openReport = useCallback(async (id: string): Promise<void> => {
    try {
      setReport(await loadReport(id));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  }, []);

  const page =
    suite === 'history'
      ? 'history'
      : suite === 'template' || suite === 'flow'
        ? suite
        : 'component';
  const scenarios = useMemo(() => catalog?.scenarios ?? [], [catalog]);
  const detailResultOf = useCallback(
    (check: RegressionCheckView): RegressionCheckResultView | undefined => {
      if (detail !== null && detail.archive !== null) {
        const archived = archiveResultOf(check, detail.archive);
        if (archived !== undefined) return archived;
      }
      return resultOf(check);
    },
    [detail, resultOf]
  );
  const detailStatus: RegressionStatus =
    detail === null
      ? 'todo'
      : detail.archive !== null
        ? archiveStatus(detail.archive)
        : statusOf(detail.scene);
  const active = busy || run.running;
  return (
    <div className="regPage">
      {problem === '' ? null : (
        <p role="alert" className="testRecordFail regProblem">
          {problem}
        </p>
      )}
      {run.running ? (
        <p role="status" className="regRunLine">
          全量回归进行中 · {run.progress?.done ?? 0}/
          {run.progress?.total ?? catalog?.cases.length ?? 0}
          ，报告会在这批结束后生成。
        </p>
      ) : null}
      <div className="regPhone">
        <select
          aria-label="选择回归页面"
          value={page}
          onChange={event => onNavigate(event.target.value)}
        >
          <option value="template">模板</option>
          <option value="component">组件</option>
          <option value="flow">用户流程</option>
          <option value="history">执行记录</option>
        </select>
        <span className="regSp" />
        <button
          type="button"
          className="regPrimary"
          disabled={active || catalog === null}
          onClick={() => void startFullRun()}
        >
          {run.running
            ? '全量回归中 · ' +
              (run.progress?.done ?? 0) +
              '/' +
              (run.progress?.total ?? catalog?.cases.length ?? 0)
            : '运行全量回归'}
        </button>
      </div>
      {catalog === null ? (
        <p className="regHint">正在读用例…</p>
      ) : page === 'history' ? (
        <RunRecords reports={reports} loading={loadingReports} onOpen={id => void openReport(id)} />
      ) : (
        <CaseBoard
          key={page}
          suite={page}
          scenarios={scenarios}
          busy={active}
          statusOf={statusOf}
          onOpen={scene => setDetail({ scene, archive: null })}
          onRun={checks => void execute(checks)}
        />
      )}
      {report === null ? null : (
        <ReportDialog
          key={report.summary.id}
          report={report}
          cases={catalog?.cases ?? []}
          onOpen={row => setDetail({ scene: sceneOfRow(row, scenarios), archive: row })}
          onClose={() => setReport(null)}
        />
      )}
      {detail === null ? null : (
        <CaseDetail
          key={detail.scene.id + (detail.archive?.at ?? '')}
          scene={detail.scene}
          status={detailStatus}
          resultOf={detailResultOf}
          runningOf={check => runningChecks.has(check.id)}
          busy={active}
          archive={detail.archive !== null}
          onRun={checks => void execute(checks)}
          onApprove={(check, runId) => approve(check, runId)}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
}
