/**
 * 交互用例面板
 *
 * 职责：列出当前模板的交互用例，逐条或整批运行并展示步骤结果。
 * 边界：只发请求与展示，不点击页面、不定义用例。
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';

import type { InteractionCatalogView, InteractionRunView } from '../../../types/protocol';
import { fetchInteractionCases, runInteraction } from '../../../utils/api';

/** 交互用例面板入参 */
export interface InteractionWorkbenchProps {
  /** 当前模板 id */
  readonly template: string;
}

/** 交互用例面板 */
export function InteractionWorkbench({ template }: InteractionWorkbenchProps): ReactNode {
  const [catalog, setCatalog] = useState<InteractionCatalogView | null>(null);
  const [runs, setRuns] = useState<Readonly<Record<string, InteractionRunView>>>({});
  const [running, setRunning] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setCatalog(null);
    setProblem(null);
    void fetchInteractionCases(template)
      .then(next => {
        if (alive) setCatalog(next);
      })
      .catch((error: unknown) => {
        if (alive) setProblem(error instanceof Error ? error.message : String(error));
      });
    return () => {
      alive = false;
    };
  }, [template]);

  const start = useCallback(
    async (caseIds?: readonly string[]): Promise<void> => {
      if (running) return;
      setRunning(true);
      setProblem(null);
      try {
        const result = await runInteraction({
          origin: window.location.origin,
          ...(caseIds === undefined ? {} : { caseIds })
        });
        setRuns(current => {
          const next = { ...current };
          for (const run of result.runs) next[run.caseId] = run;
          return next;
        });
      } catch (error) {
        setProblem(error instanceof Error ? error.message : String(error));
      } finally {
        setRunning(false);
      }
    },
    [running]
  );

  const cases = catalog?.cases ?? [];
  const allIds = cases.map(item => item.id);

  return (
    <div className="testInteraction">
      <div className="testInteractionHead">
        <h3 className="testInteractionTitle">交互用例</h3>
        <span className="testInteractionCount">{cases.length}</span>
        <button
          type="button"
          className="labPrimaryButton"
          disabled={running || cases.length === 0}
          onClick={() => {
            void start(allIds);
          }}
        >
          {running ? '执行中…' : '全部运行'}
        </button>
      </div>
      <p className="testInteractionHint">
        点按钮会真开浏览器：站内看地址与元素，外链看新标签页地址；结果只在本页展示。
      </p>
      {problem === null ? null : <p className="testProblem">{problem}</p>}
      {catalog === null ? (
        <p className="testInteractionEmpty">正在读交互用例…</p>
      ) : cases.length === 0 ? (
        <p className="testInteractionEmpty">这个模板还没有登记交互用例。</p>
      ) : (
        <div className="testInteractionList">
          {cases.map(item => {
            const run = runs[item.id];
            return (
              <section className="testInteractionCase" key={item.id}>
                <div className="testInteractionCaseHead">
                  <span className="testInteractionCaseLabel">{item.label}</span>
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => {
                      void start([item.id]);
                    }}
                  >
                    运行
                  </button>
                </div>
                <p className="testInteractionCaseNote">{item.note}</p>
                <ol className="testInteractionSteps">
                  {item.steps.map(step => (
                    <li className="testInteractionStep" key={step}>
                      {step}
                    </li>
                  ))}
                </ol>
                {run === undefined ? null : (
                  <div className="testInteractionResult" data-ok={run.ok ? 'true' : 'false'}>
                    <div className="testInteractionResultHead">
                      <b>{run.ok ? '通过' : '失败'}</b>
                      <span>{run.ms}ms</span>
                    </div>
                    {run.steps.map(step => (
                      <p
                        className="testInteractionStepResult"
                        data-ok={step.ok ? 'true' : 'false'}
                        key={`${item.id}-${step.label}`}
                      >
                        {step.ok ? '✓' : '✗'} {step.label}：{step.detail}
                      </p>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
