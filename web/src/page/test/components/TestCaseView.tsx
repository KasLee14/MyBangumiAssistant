/**
 * 视觉用例详情
 *
 * 职责：渲染一张大图（基准/本次/差异）与右侧判定、步骤和动作。
 * 边界：不取数、不执行；结果与回调都由页面传入。
 */
import { type ReactNode } from 'react';

import type {
  VisualCaseView,
  VisualRunView,
  VisualSizeView,
  VisualStatus
} from '../../../types/protocol';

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
export type ImageView = 'baseline' | 'actual' | 'diff';

/** 视图标签 */
export const VIEWS: readonly { value: ImageView; label: string }[] = [
  { value: 'baseline', label: '基准图' },
  { value: 'actual', label: '本次截图' },
  { value: 'diff', label: '差异图' }
];

/** 取图片地址；没有执行记录时全为 null */
function sourceOf(run: VisualRunView | undefined, name: string | undefined): string | null {
  if (run === undefined || name === undefined) return null;
  return `./api/visual/image?run=${encodeURIComponent(run.runId)}&name=${encodeURIComponent(name)}`;
}

/** 基线图地址；没有基线时返回 null */
export function baselineHref(item: VisualCaseView): string | null {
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
    return <p className="testEmpty">{`${label}：${empty}`}</p>;
  }
  return (
    <figure className="testHero">
      <img
        src={src}
        alt={label}
        style={width === null ? undefined : { width: `${width}px` }}
        onLoad={event => {
          const node = event.currentTarget;
          if (width === null) node.style.width = `${Math.round(node.naturalWidth / 2)}px`;
        }}
      />
      <span className="testHeroTag">{label}</span>
    </figure>
  );
}

/** 视觉用例详情入参 */
export interface TestCaseViewProps {
  /** 用例 */
  readonly item: VisualCaseView;
  /** 该用例本次结果 */
  readonly run: VisualRunView | undefined;
  /** 当前大图视图 */
  readonly view: ImageView;
  /** 是否有别的用例在跑 */
  readonly busy: boolean;
  /** 跑这一条 */
  onRun(): void;
  /** 用这次结果批准基线 */
  onApprove(): void;
}

/** 视觉用例详情 */
export function TestCaseView({
  item,
  run,
  view,
  busy,
  onRun,
  onApprove
}: TestCaseViewProps): ReactNode {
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
  const widths: Record<ImageView, number | null> = {
    baseline: cssWidthOf(run?.baselineSize, scale),
    actual: cssWidthOf(run?.actualSize, scale),
    diff: cssWidthOf(run?.actualSize, scale)
  };

  return (
    <div className="testWorkbench">
      <section className="testStage">
        <div className="testStageBar">
          <span className="testBadge" data-status={status}>
            {statusText}
          </span>
          <span className="testStageHint">
            {sizeText(activeView === 'baseline' ? run?.baselineSize : run?.actualSize, scale)}
          </span>
        </div>
        <div className="testCanvas">
          <Hero
            label={VIEWS.find(option => option.value === activeView)?.label ?? ''}
            src={sources[activeView]}
            width={widths[activeView]}
            empty={activeView === 'baseline' ? '还没有基线' : '执行后显示'}
          />
        </div>
      </section>
      <aside className="testJudge">
        <p className="testJudgeTitle">判定</p>
        {run === undefined ? (
          <p className="testHint">执行后显示差异与尺寸。</p>
        ) : (
          <>
            <ul className="testFacts">
              <li>{`差异像素：${run.diffPixels ?? 0}`}</li>
              <li>{`差异占比：${((run.diffRatio ?? 0) * 100).toFixed(2)}%`}</li>
              <li>{`基线尺寸：${sizeText(run.baselineSize, scale)}`}</li>
              <li>{`本次尺寸：${sizeText(run.actualSize, scale)}`}</li>
              <li>{`阈值：像素 ${item.threshold.pixel} · 占比 ${(item.threshold.ratio * 100).toFixed(2)}%`}</li>
            </ul>
            {run.message === undefined ? null : <p className="testProblem">{run.message}</p>}
            <details className="testStepsFold">
              <summary>{`查看步骤（${run.steps.length}）`}</summary>
              <ol className="testSteps">
                {run.steps.map((step, index) => (
                  <li className="testStep" key={`${index}-${step.title}`} data-state={step.state}>
                    <span className="testStepTitle">{step.title}</span>
                    <span className="testStepSummary">{step.summary}</span>
                  </li>
                ))}
              </ol>
            </details>
          </>
        )}
      </aside>
      <footer className="testActions">
        <button
          type="button"
          className="dockGhost"
          onClick={() => {
            void navigator.clipboard.writeText(item.id);
          }}
        >
          复制用例 ID
        </button>
        <span className="testSpacer" />
        <button
          type="button"
          className="dockGhost"
          disabled={
            item.expect === 'mismatch' || run === undefined || busy || run.actual === undefined
          }
          onClick={onApprove}
          title={item.expect === 'mismatch' ? '自检用例的基线不允许在这里批准' : undefined}
        >
          {item.expect === 'mismatch' ? '自检用例不可批准' : '批准为基线'}
        </button>
        <button type="button" className="dockPrimary" disabled={busy} onClick={onRun}>
          {run === undefined ? '开始执行' : '再跑一次'}
        </button>
      </footer>
    </div>
  );
}
