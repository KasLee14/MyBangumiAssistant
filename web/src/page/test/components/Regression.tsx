/**
 * 回归工作台
 *
 * 职责：装配用例面板、覆盖矩阵、执行记录与报告弹窗，发起执行并刷新状态。
 * 边界：结果与报告都由宿主给出；页面只展示与触发。
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type {
  InteractionRecordView,
  RegressionCaseView,
  RegressionReportSummaryView,
  RegressionReportView,
  RegressionResultView,
  RegressionStatus
} from '@bgm/contract';

import { caseStatus, latestOf, recordStatus } from '../utils/regression';
import {
  loadCatalog,
  loadHistory,
  loadReport,
  loadReports,
  runCases,
  startFullRun,
  useRegressionRun
} from '../utils/regressionData';
import { CaseBoard } from './regression/CaseBoard';
import { CaseDetail } from './regression/CaseDetail';
import { CoverageMatrix } from './regression/CoverageMatrix';
import { ReportDialog } from './regression/ReportDialog';
import { RunRecords } from './regression/RunRecords';

/** 一页用例 */
type Suite = 'component' | 'mock' | 'flow';

/** 详情状态 */
interface DetailState {
  /** 当前用例 */
  view: RegressionCaseView;
  /** 从报告打开时带上那次快照 */
  archive: RegressionResultView | null;
}

/** 详情里的结论 */
interface DetailFacts {
  /** 结论 */
  status: RegressionStatus;
  /** 逐步骤结果 */
  steps: RegressionResultView['steps'];
  /** 失败说明 */
  message?: string;
  /** 耗时 */
  ms: number;
  /** 完成时间 */
  at: number;
}

/** 取一条用例的展示事实：历史快照优先，其次最近一次执行 */
function factsOf(
  view: RegressionCaseView,
  archive: RegressionResultView | null,
  records: readonly InteractionRecordView[],
  reportRows: readonly RegressionResultView[]
): DetailFacts {
  if (archive !== null) {
    return {
      status: archive.status,
      steps: archive.steps,
      ms: archive.ms,
      at: archive.at,
      ...(archive.message === undefined ? {} : { message: archive.message })
    };
  }
  const record = latestOf(view.id, records);
  const report = reportRows.find(item => item.caseId === view.id);
  if (record !== undefined && (report === undefined || record.at >= report.at)) {
    return {
      status: recordStatus(record),
      steps: record.steps,
      ms: record.ms,
      at: record.at,
      ...(record.message === undefined ? {} : { message: record.message })
    };
  }
  if (report !== undefined) {
    return {
      status: report.status,
      steps: report.steps,
      ms: report.ms,
      at: report.at,
      ...(report.message === undefined ? {} : { message: report.message })
    };
  }
  return { status: 'todo', steps: [], ms: 0, at: 0 };
}

/** 回归工作台属性 */
interface RegressionProps {
  /** 当前页面 */
  suite: string;
  /** 只看某个业务组件或模板 */
  target: string | null;
  /** 切页 */
  onNavigate: (suite: string) => void;
}

/** 回归工作台 */
export function Regression({ suite, target, onNavigate }: RegressionProps): ReactNode {
  const run = useRegressionRun();
  const [cases, setCases] = useState<readonly RegressionCaseView[] | null>(null);
  const [records, setRecords] = useState<readonly InteractionRecordView[]>([]);
  const [reportRows, setReportRows] = useState<readonly RegressionResultView[]>([]);
  const [reports, setReports] = useState<readonly RegressionReportSummaryView[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingReports, setLoadingReports] = useState(true);
  const [problem, setProblem] = useState('');
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [report, setReport] = useState<RegressionReportView | null>(null);
  const finished = useRef(0);

  /** 重新读目录、最近结果与批次报告 */
  const reload = useCallback(async (): Promise<void> => {
    const [catalog, history, list] = await Promise.all([
      loadCatalog(),
      loadHistory(),
      loadReports()
    ]);
    setCases(catalog.cases);
    setRecords(history);
    setReports(list.reports);
    setLoadingReports(false);
    const newest = list.reports[0];
    if (newest === undefined) {
      setReportRows([]);
      return;
    }
    const latest = await loadReport(newest.id).catch(() => null);
    setReportRows(latest?.rows ?? []);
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
    (view: RegressionCaseView): RegressionStatus => caseStatus(view, records, reportRows),
    [records, reportRows]
  );

  /** 执行一组用例，完成后刷新状态 */
  const execute = useCallback(
    async (views: readonly RegressionCaseView[]): Promise<void> => {
      if (!views.length) return;
      setBusy(true);
      setProblem('');
      try {
        await runCases(views.map(view => view.id));
        await reload();
      } catch (error) {
        setProblem(error instanceof Error ? error.message : String(error));
      } finally {
        setBusy(false);
      }
    },
    [reload]
  );

  const openReport = useCallback(async (id: string): Promise<void> => {
    try {
      setReport(await loadReport(id));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  }, []);

  const all = useMemo(() => cases ?? [], [cases]);
  const page = suite === 'matrix' || suite === 'history' ? suite : (suite as Suite);
  const boardCases = useMemo(() => {
    if (page === 'component')
      return all.filter(item => item.category === 'replay' || item.category === 'live');
    if (page === 'mock') return all.filter(item => item.category === 'mock');
    if (page === 'flow') return all.filter(item => item.category === 'flow');
    return all;
  }, [all, page]);
  const detailFacts =
    detail === null ? null : factsOf(detail.view, detail.archive, records, reportRows);
  const active = busy || run.running;
  return (
    <div className="testRecordsBody regPage">
      {problem === '' ? null : (
        <p role="alert" className="testRecordFail regProblem">
          {problem}
        </p>
      )}
      {run.running ? (
        <p role="status" className="regRunLine">
          全量回归进行中 · {run.progress?.done ?? 0}/{run.progress?.total ?? all.length}
          ，报告会在这批结束后生成。
        </p>
      ) : null}
      <div className="regPhone">
        <select
          aria-label="选择回归页面"
          value={page}
          onChange={event => onNavigate(event.target.value)}
        >
          <option value="component">组件用例</option>
          <option value="mock">模板交互</option>
          <option value="flow">用户流程</option>
          <option value="matrix">覆盖矩阵</option>
          <option value="history">执行记录</option>
        </select>
        <span className="regSp" />
        <button
          type="button"
          className="regPrimary"
          disabled={active || cases === null}
          onClick={() => void startFullRun()}
        >
          {run.running
            ? '全量回归中 · ' +
              (run.progress?.done ?? 0) +
              '/' +
              (run.progress?.total ?? all.length)
            : '运行全量回归'}
        </button>
      </div>
      {cases === null ? (
        <p className="regHint">正在读用例…</p>
      ) : page === 'matrix' ? (
        <CoverageMatrix
          cases={all}
          statusOf={statusOf}
          onOpen={view => setDetail({ view, archive: null })}
        />
      ) : page === 'history' ? (
        <RunRecords reports={reports} loading={loadingReports} onOpen={id => void openReport(id)} />
      ) : (
        <CaseBoard
          key={page + (target ?? '')}
          suite={page}
          cases={boardCases}
          focus={target}
          busy={active}
          statusOf={statusOf}
          onOpen={view => setDetail({ view, archive: null })}
          onRun={views => void execute(views)}
        />
      )}
      {report === null ? null : (
        <ReportDialog
          key={report.summary.id}
          report={report}
          cases={all}
          onOpen={row => setDetail({ view: viewOfDetail(row, all), archive: row })}
          onClose={() => setReport(null)}
        />
      )}
      {detail === null || detailFacts === null ? null : (
        <CaseDetail
          key={detail.view.id + (detail.archive?.at ?? '')}
          view={detail.view}
          status={detailFacts.status}
          steps={detailFacts.steps}
          message={detailFacts.message}
          ms={detailFacts.ms}
          at={detailFacts.at}
          archive={detail.archive !== null}
          running={active}
          onRun={() => void execute([detail.view])}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
}

/** 报告行对应的当前用例；目录里已没有时按报告行兜底 */
function viewOfDetail(
  row: RegressionResultView,
  cases: readonly RegressionCaseView[]
): RegressionCaseView {
  const found = cases.find(item => item.id === row.caseId);
  return (
    found ?? {
      id: row.caseId,
      category: row.category,
      groupId: row.groupId,
      scope: 'component',
      label: row.label,
      note: '这条用例已不在当前清单里，只保留那次执行的结论。',
      steps: row.steps.map(step => step.label),
      args: {},
      hasScene: false
    }
  );
}
