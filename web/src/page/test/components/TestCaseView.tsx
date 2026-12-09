/**
 * 视觉用例详情
 *
 * 职责：同一页并排展示基准图、本次截图与差异图，附判定、步骤和动作。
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

/** 取图片地址；没有执行记录时返回 null */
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

/** 一张截图 */
function Shot({
  label,
  src,
  width,
  size,
  empty
}: {
  label: string;
  src: string | null;
  width: number | null;
  size: string;
  empty: string;
}): ReactNode {
  return (
    <figure className="testShot">
      <figcaption className="testShotLabel">{label}</figcaption>
      {src === null ? (
        <p className="testShotEmpty">{empty}</p>
      ) : (
        <img
          className="testShotImage"
          src={src}
          alt={label}
          style={width === null ? undefined : { width: `${width}px` }}
          onLoad={event => {
            const node = event.currentTarget;
            if (width === null) node.style.width = `${Math.round(node.naturalWidth / 2)}px`;
          }}
        />
      )}
      <span className="testShotSize">{`尺寸 ${size}`}</span>
    </figure>
  );
}

/** 视觉用例详情入参 */
export interface TestCaseViewProps {
  /** 用例 */
  readonly item: VisualCaseView;
  /** 该用例本次结果 */
  readonly run: VisualRunView | undefined;
  /** 是否有别的用例在跑 */
  readonly busy: boolean;
  /** 跑这一条 */
  onRun(): void;
  /** 用这次结果批准基线 */
  onApprove(): void;
}

/** 视觉用例详情 */
export function TestCaseView({ item, run, busy, onRun, onApprove }: TestCaseViewProps): ReactNode {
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
  const widths = {
    baseline: cssWidthOf(run?.baselineSize, scale),
    actual: cssWidthOf(run?.actualSize, scale)
  };

  return (
    <div className="testWorkbench">
      <div className="testGallery">
        <Shot
          label="基准图"
          src={sources.baseline}
          width={widths.baseline}
          size={sizeText(run?.baselineSize, scale)}
          empty="还没有基线"
        />
        <Shot
          label="本次截图"
          src={sources.actual}
          width={widths.actual}
          size={sizeText(run?.actualSize, scale)}
          empty="执行后显示"
        />
        <Shot
          label="差异图"
          src={sources.diff}
          width={widths.actual}
          size={sizeText(run?.actualSize, scale)}
          empty="执行后显示"
        />
      </div>
      <aside className="testJudge">
        <p className="testJudgeTitle">
          判定
          <span className="testBadge" data-status={status}>
            {statusText}
          </span>
        </p>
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
