/**
 * 视觉用例详情
 *
 * 职责：工作台布局——左侧同组用例、中间原尺寸大图、右侧判定与可折叠步骤。
 * 边界：不取数、不执行；结果与回调都由浮标传入。
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import type {
  VisualCaseView,
  VisualGroupView,
  VisualRunView,
  VisualSizeView,
  VisualStatus
} from '../../../../types/protocol';

/** 状态词 */
const STATUS_TEXT: Readonly<Record<VisualStatus | 'idle', string>> = {
  idle: '尚未执行',
  pass: '通过',
  changed: '有变化',
  missing: '缺基线',
  orphan: '基线多余',
  error: '执行失败'
};

/** 大图视图 */
type ImageView = 'baseline' | 'actual' | 'diff';

/** 视图标签 */
const VIEWS: readonly { key: ImageView; label: string }[] = [
  { key: 'baseline', label: '基准图' },
  { key: 'actual', label: '本次截图' },
  { key: 'diff', label: '差异图' }
];

/** 详情入参 */
export interface VisualCaseDialogProps {
  /** 用例 */
  readonly item: VisualCaseView;
  /** 该用例本次结果 */
  readonly run: VisualRunView | undefined;
  /** 全部用例，用来列出同组兄弟 */
  readonly groups: readonly VisualGroupView[];
  /** 本次执行结果，用来给左列标状态 */
  readonly runs: readonly VisualRunView[];
  /** 是否有别的用例在跑 */
  readonly busy: boolean;
  /** 切到同组另一条 */
  onPick(item: VisualCaseView): void;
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

/** 基线图地址；没有基线时返回 null */
function baselineHref(item: VisualCaseView): string | null {
  if (!item.hasBaseline) return null;
  return `./api/visual/baseline?component=${encodeURIComponent(item.component)}&id=${encodeURIComponent(item.id)}`;
}

/** 图片按 CSS 尺寸显示：2x 截图折半，保持排版大小 */
function cssWidthOf(size: VisualSizeView | undefined, scale: number): number | null {
  if (size === undefined) return null;
  return Math.max(1, Math.round(size.width / (scale > 0 ? scale : 1)));
}

/** 尺寸文案按 CSS 像素给 */
function sizeText(size: VisualSizeView | undefined, scale: number): string {
  if (size === undefined) return '—';
  return `${cssWidthOf(size, scale) ?? '—'}×${Math.round(size.height / (scale > 0 ? scale : 1))}`;
}

/** 左列状态文案 */
function stateOf(item: VisualCaseView, runs: readonly VisualRunView[]): string {
  const run = runs.find(candidate => candidate.caseId === item.id);
  if (run === undefined) return '未跑';
  if (item.expect === 'mismatch') return run.status === 'changed' ? '自检通过' : '自检失败';
  return STATUS_TEXT[run.status] ?? STATUS_TEXT.idle;
}

/** 大图 */
function Hero({
  label,
  src,
  width,
  empty
}: {
  label: string;
  src: string | null;
  width: number | null;
  empty: string;
}): ReactNode {
  if (src === null) {
    return <p className="labVisualEmpty">{`${label}：${empty}`}</p>;
  }
  return (
    <figure className="labVisualHero">
      <img
        src={src}
        alt={label}
        style={width === null ? undefined : { width: `${width}px` }}
        onLoad={event => {
          const node = event.currentTarget;
          if (width === null) node.style.width = `${Math.round(node.naturalWidth / 2)}px`;
        }}
      />
      <span className="labVisualHeroTag">{label}</span>
    </figure>
  );
}

/** 视觉用例详情 */
export function VisualCaseDialog({
  item,
  run,
  groups,
  runs,
  busy,
  onPick,
  onRun,
  onApprove,
  onClose
}: VisualCaseDialogProps): ReactNode {
  const [view, setView] = useState<ImageView>('actual');
  const status: VisualStatus | 'idle' = run === undefined ? 'idle' : run.status;
  const statusText =
    item.expect === 'mismatch'
      ? run === undefined
        ? '尚未执行'
        : run.status === 'changed'
          ? '自检通过'
          : '自检失败'
      : (STATUS_TEXT[status] ?? STATUS_TEXT.idle);
  const scale = run?.scale ?? 1;
  const sources = {
    baseline: run?.baseline !== undefined ? sourceOf(run, run.baseline) : baselineHref(item),
    actual: sourceOf(run, run?.actual),
    diff: sourceOf(run, run?.diff)
  };
  /** 当前视图没有图时回退到基准图，再没有就保持 */
  const activeView: ImageView =
    sources[view] !== null ? view : sources.baseline !== null ? 'baseline' : view;
  const siblings = useMemo(() => {
    const cases = groups
      .flatMap(group => group.cases)
      .filter(candidate => candidate.group === item.group);
    return cases.length === 0 ? [item] : cases;
  }, [groups, item]);
  const widths: Record<ImageView, number | null> = {
    baseline: cssWidthOf(run?.baselineSize, scale),
    actual: cssWidthOf(run?.actualSize, scale),
    diff: cssWidthOf(run?.actualSize, scale)
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  return (
    <div
      className="labVisualOverlay"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="labVisualDialog appGlass"
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
      >
        <header className="labVisualDialogHead">
          <h2 className="labVisualDialogTitle">{item.title}</h2>
          <span className="labVisualBadge" data-status={status}>
            {statusText}
          </span>
          <button type="button" className="labVisualCloseTop" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </header>
        <div className="labVisualWorkbench">
          <aside className="labVisualCaseList">
            <p className="labVisualCaseListTitle">{`${item.group} · ${siblings.length}`}</p>
            {siblings.map(candidate => {
              const thumb = baselineHref(candidate);
              return (
                <button
                  type="button"
                  className="labVisualCaseItem"
                  data-active={candidate.id === item.id ? 'true' : 'false'}
                  key={candidate.id}
                  onClick={() => onPick(candidate)}
                >
                  {thumb === null ? (
                    <span className="labVisualCaseThumb" aria-hidden="true" />
                  ) : (
                    <img className="labVisualCaseThumb" src={thumb} alt="" loading="lazy" />
                  )}
                  <span className="labVisualCaseMeta">
                    <span className="labVisualCaseName">{candidate.label}</span>
                    <span className="labVisualCaseState">{stateOf(candidate, runs)}</span>
                  </span>
                </button>
              );
            })}
          </aside>
          <section className="labVisualStage">
            <div className="labVisualStageBar">
              <div className="labVisualSeg">
                {VIEWS.map(option => (
                  <button
                    key={option.key}
                    type="button"
                    data-on={activeView === option.key ? 'true' : undefined}
                    disabled={sources[option.key] === null}
                    onClick={() => {
                      setView(option.key);
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <span className="labSpacer" />
              <span className="labVisualStageHint">
                {sizeText(activeView === 'baseline' ? run?.baselineSize : run?.actualSize, scale)}
              </span>
            </div>
            <div className="labVisualCanvas">
              <Hero
                label={VIEWS.find(option => option.key === activeView)?.label ?? ''}
                src={sources[activeView]}
                width={widths[activeView]}
                empty={activeView === 'baseline' ? '还没有基线' : '执行后显示'}
              />
            </div>
          </section>
          <aside className="labVisualSide">
            <p className="labVisualSideTitle">判定</p>
            {run === undefined ? (
              <p className="labVisualHint">执行后显示差异与尺寸。</p>
            ) : (
              <>
                <ul className="labVisualFacts">
                  <li>{`差异像素：${run.diffPixels ?? 0}`}</li>
                  <li>{`差异占比：${((run.diffRatio ?? 0) * 100).toFixed(2)}%`}</li>
                  <li>{`基线尺寸：${sizeText(run.baselineSize, scale)}`}</li>
                  <li>{`本次尺寸：${sizeText(run.actualSize, scale)}`}</li>
                  <li>{`阈值：像素 ${item.threshold.pixel} · 占比 ${(item.threshold.ratio * 100).toFixed(2)}%`}</li>
                </ul>
                {run.message === undefined ? null : (
                  <p className="labVisualProblem">{run.message}</p>
                )}
                <details className="labVisualStepsFold">
                  <summary>{`查看步骤（${run.steps.length}）`}</summary>
                  <ol className="labVisualSteps">
                    {run.steps.map((step, index) => (
                      <li
                        className="labVisualStep"
                        key={`${index}-${step.title}`}
                        data-state={step.state}
                      >
                        <span className="labVisualStepTitle">{step.title}</span>
                        <span className="labVisualStepSummary">{step.summary}</span>
                      </li>
                    ))}
                  </ol>
                </details>
              </>
            )}
          </aside>
        </div>
        <footer className="labVisualDialogFoot">
          <button
            type="button"
            className="dockGhost"
            onClick={() => {
              void navigator.clipboard.writeText(item.id);
            }}
          >
            复制用例 ID
          </button>
          <span className="labSpacer" />
          <button
            type="button"
            className="dockGhost"
            disabled={
              item.expect === 'mismatch' || run === undefined || busy || run.actual === undefined
            }
            onClick={onApprove}
            title={item.expect === 'mismatch' ? '自检用例的基线不允许在浮窗里批准' : undefined}
          >
            {item.expect === 'mismatch' ? '自检用例不可批准' : '批准为基线'}
          </button>
          <button type="button" className="dockPrimary" disabled={busy} onClick={onRun}>
            {run === undefined ? '开始执行' : '再跑一次'}
          </button>
          <button type="button" className="dockGhost" onClick={onClose}>
            关闭
          </button>
        </footer>
      </section>
    </div>
  );
}
