/**
 * 视觉用例详情
 *
 * 职责：左右分栏展示对比图、参数与判定，并提供执行与批准动作。
 * 边界：不取数、不执行；结果与回调都由浮标传入。
 */
import { useEffect, useState, type ReactNode } from 'react';
import type { VisualCaseView, VisualRunView, VisualStatus } from '../../../../types/protocol';
import { VisualCompare, type CompareMode } from './VisualCompare';

/** 状态词 */
const STATUS_TEXT: Readonly<Record<VisualStatus | 'idle', string>> = {
  idle: '尚未执行',
  pass: '通过',
  changed: '有变化',
  missing: '缺基线',
  orphan: '基线多余',
  error: '执行失败',
};

/** 详情入参 */
export interface VisualCaseDialogProps {
  /** 用例 */
  readonly item: VisualCaseView;
  /** 该用例最近一次结果 */
  readonly run: VisualRunView | undefined;
  /** 是否有别的用例在跑 */
  readonly busy: boolean;
  /** 跑这一条 */
  onRun(): void;
  /** 用这次结果批准基线 */
  onApprove(): void;
  /** 关闭 */
  onClose(): void;
}

/** 取图片地址；没有执行记录时全为 null */
function sourceOf(run: VisualRunView | undefined, name: string | undefined): string | null {
  if (run === undefined || name === undefined) return null;
  return `./api/visual/image?run=${encodeURIComponent(run.runId)}&name=${encodeURIComponent(name)}`;
}

/** 视觉用例详情 */
export function VisualCaseDialog({
  item, run, busy, onRun, onApprove, onClose,
}: VisualCaseDialogProps): ReactNode {
  const [mode, setMode] = useState<CompareMode>('actual');
  const status: VisualStatus | 'idle' = run === undefined ? 'idle' : run.status;
  const statusText = item.expect === 'mismatch'
    ? run === undefined ? '尚未执行' : run.status === 'changed' ? '自检通过' : '自检失败'
    : STATUS_TEXT[status] ?? STATUS_TEXT.idle;  const caption = run?.actualSize === undefined ? '' : `${run.actualSize.width}×${run.actualSize.height}`;
  const sources = {
    baseline: sourceOf(run, run?.baseline),
    actual: sourceOf(run, run?.actual),
    diff: sourceOf(run, run?.diff),
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); };
  }, [onClose]);

  return (
    <div
      className="labVisualOverlay"
      role="presentation"
      onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section
        className="labVisualDialog appGlass"
        role="dialog"
        aria-modal="true"
        aria-label={`${item.component} · ${item.title}`}
      >
        <header className="labVisualDialogHead">
          <div className="labVisualDialogTitles">
            <h2 className="labVisualDialogTitle">{item.title}</h2>
            <p className="labVisualDialogSub">{`${item.component} · ${item.kind} · ${item.case} · 截图 ${item.shot}`}</p>
          </div>
          <span className="labVisualBadge" data-status={status}>{statusText}</span>
          <button type="button" className="dockPanelClose" onClick={onClose} aria-label="关闭">×</button>
        </header>
        <div className="labVisualDialogBody">
          <VisualCompare mode={mode} onMode={setMode} sources={sources} caption={caption} />
          <aside className="labVisualSide">
            <section className="labVisualBlock">
              <p className="labVisualBlockTitle">判定</p>
              {run === undefined
                ? <p className="labVisualHint">还没有执行记录。</p>
                : (
                  <ul className="labVisualFacts">
                    <li>{`差异像素：${run.diffPixels ?? 0}`}</li>
                    <li>{`差异占比：${((run.diffRatio ?? 0) * 100).toFixed(2)}%`}</li>
                    <li>{`基线尺寸：${run.baselineSize === undefined ? '—' : `${run.baselineSize.width}×${run.baselineSize.height}`}`}</li>
                    <li>{`本次尺寸：${run.actualSize === undefined ? '—' : `${run.actualSize.width}×${run.actualSize.height}`}`}</li>
                    <li>{`阈值：像素 ${item.threshold.pixel} · 占比 ${(item.threshold.ratio * 100).toFixed(2)}%`}</li>
                  </ul>
                )}
              {run?.message === undefined ? null : <p className="labVisualProblem">{run.message}</p>}
            </section>
            <section className="labVisualBlock">
              <p className="labVisualBlockTitle">步骤</p>
              {run === undefined
                ? <p className="labVisualHint">执行后逐步显示。</p>
                : (
                  <ol className="labVisualSteps">
                    {run.steps.map((step, index) => (
                      <li className="labVisualStep" key={`${index}-${step.title}`} data-state={step.state}>
                        <span className="labVisualStepTitle">{step.title}</span>
                        <span className="labVisualStepSummary">{step.summary}</span>
                        <span className="labVisualStepMs">{step.ms > 0 ? `${step.ms}ms` : ''}</span>
                      </li>
                    ))}
                  </ol>
                )}
            </section>
            <section className="labVisualBlock">
              <p className="labVisualBlockTitle">用例说明</p>
              <p className="labVisualHint">{item.note ?? '—'}</p>
            </section>
          </aside>
        </div>
        <footer className="labVisualDialogFoot">
          <button
            type="button"
            className="labGhost"
            onClick={() => { void navigator.clipboard.writeText(item.id); }}
          >
            复制用例 ID
          </button>
          <span className="labSpacer" />
          <button
            type="button"
            className="labGhost"
            disabled={item.expect === 'mismatch' || run === undefined || busy || run.actual === undefined}
            onClick={onApprove}
            title={item.expect === 'mismatch' ? '自检用例的基线不允许在浮窗里批准' : undefined}
          >
            {item.expect === 'mismatch' ? '自检用例不可批准' : '批准为基线'}
          </button>
          <button type="button" className="labPrimary" disabled={busy} onClick={onRun}>
            {run === undefined ? '开始执行' : '再跑一次'}
          </button>
          <button type="button" className="labGhost" onClick={onClose}>关闭</button>
        </footer>
      </section>
    </div>
  );
}
