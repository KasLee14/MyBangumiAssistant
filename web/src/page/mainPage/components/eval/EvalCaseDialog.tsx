/**
 * 评估用例弹窗
 *
 * 职责：左栏画本次执行的流程，右栏放指标验收与断言，底部给执行与关闭。
 * 边界：执行与指标都由宿主完成；弹窗只发起、轮询进度并渲染结果。
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';

import {
  evalCaseClosed,
  evalRunRecorded,
  selectEvalRuns,
  useAppDispatch,
  useAppSelector
} from '../../../../store';
import type {
  EvalCaseView,
  EvalRunView,
  EvalStepView,
  EvalTurnResultView
} from '../../../../types/protocol';
import { cancelRound, fetchEvalCases, fetchEvalProgress, runEvalCase } from '../../../../utils/api';
import { Modal } from '../dialog/Modal';
import { EvalMetricTable } from './EvalMetricTable';

/** 结果状态词 */
const STATUS_LABEL: Readonly<Record<EvalRunView['status'], string>> = {
  pass: '通过',
  fail: '未达标',
  error: '执行失败',
  skipped: '已跳过'
};

/** 步骤记号 */
const STEP_GLYPH: Readonly<Record<EvalStepView['kind'], string>> = {
  input: '↳',
  reasoning: '◌',
  tool: '⌕',
  answer: '✓'
};

/** 进度轮询间隔；每轮结束最多等这么久 */
const POLL_MS = 700;

/** 一轮卡片 */
function TurnCard({ turn }: { turn: EvalTurnResultView }): ReactNode {
  return (
    <div className="evalTurnCard">
      <div className="evalTurnHead">
        <span className="evalTurnNo">第 {turn.index} 轮</span>
        <span className="evalTurnInput">{turn.input}</span>
        <span className="evalTurnMs">
          {turn.metrics === null ? '—' : `${(turn.metrics.totalMs / 1000).toFixed(1)}s`}
        </span>
      </div>
      <ol className="evalSteps">
        {turn.steps.map((step, index) => (
          <li
            className="evalStep"
            key={`${turn.index}-${index}`}
            data-kind={step.kind}
            data-state={step.state}
          >
            <span className="evalStepDot" aria-hidden="true">
              {STEP_GLYPH[step.kind]}
            </span>
            <span className="evalStepBody">
              <span className="evalStepLabel">{step.title}</span>
              <span className="evalStepText">{step.summary}</span>
              <span className="evalStepMs">
                {step.ms > 0 ? `${(step.ms / 1000).toFixed(1)}s` : ''}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** 弹窗入参 */
interface EvalCaseDialogProps {
  /** 要看哪条用例；关闭后为 null */
  caseId: string | null;
  /** 是否正在退场 */
  leaving: boolean;
  /** 退场播完 */
  onExited(): void;
}

/** 用例详情弹窗 */
export function EvalCaseDialog({ caseId, leaving, onExited }: EvalCaseDialogProps): ReactNode {
  const dispatch = useAppDispatch();
  const runs = useAppSelector(selectEvalRuns);

  const [shownId, setShownId] = useState<string | null>(caseId);
  const [cases, setCases] = useState<readonly EvalCaseView[] | null>(null);
  const [run, setRun] = useState<EvalRunView | null>(null);
  const [live, setLive] = useState<readonly EvalTurnResultView[] | null>(null);
  const [running, setRunning] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (caseId !== null && caseId !== shownId) setShownId(caseId);

  useEffect(() => {
    let alive = true;
    fetchEvalCases()
      .then(view => {
        if (alive) setCases(view.cases);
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
    const tick = async (): Promise<void> => {
      try {
        const view = await fetchEvalProgress();
        if (!alive) return;
        if (shownId === null || view.caseId === shownId) setLive(view.turns);
      } catch {
        /* 单次失败不算错。 */
      }
    };
    void tick();
    const timer = setInterval(() => {
      void tick();
    }, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [running, shownId]);

  const current = cases?.find(item => item.id === shownId) ?? null;
  const stored = shownId === null ? undefined : runs[shownId];
  const effective = run ?? (running ? undefined : stored) ?? null;
  const turns = effective?.turns ?? live ?? [];
  const rows = effective?.rows ?? current?.metricRows ?? [];
  const inputs =
    current === null ? [] : (current.turns ?? (current.input === undefined ? [] : [current.input]));
  const checks = effective?.checks ?? [];

  const total = inputs.length;
  const statusKey = effective === null ? (running ? 'running' : 'idle') : effective.status;
  const statusText =
    effective === null ? (running ? '执行中' : '尚未执行') : STATUS_LABEL[effective.status];
  const meta = running
    ? `第 ${Math.min(turns.length + 1, Math.max(total, 1))}/${Math.max(total, 1)} 轮进行中`
    : effective === null
      ? `${total} 轮脚本 · 未执行`
      : `${(effective.durationMs / 1000).toFixed(1)}s · ${turns.length}/${total} 轮 · ${effective.checks.length} 条断言`;

  const start = useCallback(async (): Promise<void> => {
    if (current === null || running) return;
    setRunning(true);
    setRun(null);
    setLive(null);
    setProblem(null);
    try {
      const result = await runEvalCase(current.id);
      setRun(result);
      dispatch(evalRunRecorded(result));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    } finally {
      setRunning(false);
    }
  }, [current, running, dispatch]);

  const cancel = useCallback((): void => {
    void cancelRound().catch(() => {
      /* 已结束。 */
    });
  }, []);
  const close = useCallback((): void => {
    dispatch(evalCaseClosed());
  }, [dispatch]);

  const footer = (
    <div className="evalDialogFoot">
      <span className="evalStatusChip" data-status={statusKey}>
        {statusText}
      </span>
      <span className="evalStatusMeta">{meta}</span>
      <span className="evalSpacer" />
      {running ? (
        <button type="button" className="evalGhost" onClick={cancel}>
          取消本轮
        </button>
      ) : (
        <button
          type="button"
          className="evalRun"
          onClick={() => {
            void start();
          }}
          disabled={current === null}
        >
          {effective === null ? '开始执行' : '再跑一次'}
        </button>
      )}
      <button type="button" className="evalGhost" onClick={close}>
        关闭
      </button>
    </div>
  );

  const flow = turns.map(turn => <TurnCard key={turn.index} turn={turn} />);

  return (
    <Modal
      title={current?.title ?? '评估用例'}
      eyebrow={current?.note ?? '正在读取用例…'}
      className="evalDialogSurface"
      onClose={close}
      leaving={leaving}
      onExited={onExited}
      footer={footer}
    >
      <div className="evalDialog">
        <div className="evalDialogGrid">
          <div className="evalDialogFlow">
            {turns.length === 0 ? null : <div className="evalFlow">{flow}</div>}
            {running && turns.length < total ? (
              <p className="evalHint">第 {turns.length + 1} 轮进行中…</p>
            ) : null}
          </div>
          <aside className="evalDialogSide">
            <section className="evalSideBlock">
              <p className="evalSideTitle">指标验收</p>
              <EvalMetricTable rows={rows} pending={running} />
            </section>
            <section className="evalSideBlock">
              <p className="evalSideTitle">断言</p>
              {checks.length === 0 ? (
                <p className="evalHint">执行后逐条显示。</p>
              ) : (
                <ul className="evalChecks">
                  {checks.map(check => (
                    <li
                      key={`${check.type}-${check.expected}`}
                      className="evalCheck"
                      data-ok={check.ok}
                    >
                      <span className="evalCheckMark">{check.ok ? '✓' : '✗'}</span>
                      <span className="evalCheckLabel">{check.label}</span>
                      <span className="evalCheckDetail">
                        {check.ok ? check.actual : `期望 ${check.expected}，实际 ${check.actual}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {problem === null ? null : <p className="evalProblem">{problem}</p>}
          </aside>
        </div>
      </div>
    </Modal>
  );
}
