/**
 * 用例详情弹窗
 *
 * 职责：一张审计式用例卡——头部结论、截图对照、逐条断言与底部动作。
 * 边界：不取数、不执行；用例与结果都由页面传入。
 */
import { useEffect, type ReactNode } from 'react';

import type {
  VisualCaseView,
  VisualRunView,
  VisualShotTarget,
  VisualSizeView,
  VisualStatus
} from '../../../types/protocol';
import { statusTextOf, toneOfStatus } from '../utils/cases';

/** 截图目标的中文说法 */
const SHOT_TEXT: Readonly<Record<VisualShotTarget, string>> = {
  preview: '预览区块',
  viewport: '整视口',
  document: '整页',
  none: '不截图'
};

/** 卡头徽标的底色，只认这几种 */
type BadgeTone = VisualStatus | 'idle';

/** 卡头徽标 */
interface Badge {
  /** 底色 */
  tone: BadgeTone;
  /** 文案 */
  text: string;
}

/** 一条断言在卡片里的样子 */
interface AssertRow {
  /** 一句话说明 */
  label: string;
  /** 选择器 */
  selector: string;
  /** 期望值 */
  expected: string;
  /** 实际值；没跑过是 null */
  actual: string | null;
  /** 是否通过；没跑过是 null */
  ok: boolean | null;
}

/** 取执行产物地址；没有记录时返回 null */
function sourceOf(run: VisualRunView | undefined, name: string | undefined): string | null {
  if (run === undefined || name === undefined) return null;
  return `./api/visual/image?run=${encodeURIComponent(run.runId)}&name=${encodeURIComponent(name)}`;
}

/** 基线图地址；没有基线时返回 null */
function baselineHref(item: VisualCaseView): string | null {
  if (!item.hasBaseline) return null;
  return `./api/visual/baseline?component=${encodeURIComponent(item.component)}&id=${encodeURIComponent(item.id)}`;
}

/** 图片按 CSS 尺寸显示：2x 截图折半 */
function cssWidthOf(size: VisualSizeView | undefined, scale: number): number | null {
  if (size === undefined) return null;
  return Math.max(1, Math.round(size.width / (scale > 0 ? scale : 1)));
}

/** 尺寸文案按 CSS 像素给 */
function sizeText(size: VisualSizeView | undefined, scale: number): string {
  if (size === undefined) return '—';
  return `${cssWidthOf(size, scale) ?? '—'}×${Math.round(size.height / (scale > 0 ? scale : 1))}`;
}

/** 顶部总结果：断言失败优先于视觉结论，没跑过叫未执行 */
function overallBadgeOf(
  item: VisualCaseView,
  run: VisualRunView | undefined,
  rows: readonly AssertRow[]
): Badge {
  if (run === undefined) return { tone: 'idle', text: '未执行' };
  const failed = rows.filter(row => row.ok === false).length;
  if (failed > 0) return { tone: 'error', text: `${failed} 条断言失败` };
  const status = run.visualStatus ?? run.status;
  return { tone: toneOfStatus(item, status), text: statusTextOf(item, status) };
}

/** 断言逐条对上执行结果；对不上的算没跑过 */
function assertRowsOf(item: VisualCaseView, run: VisualRunView | undefined): AssertRow[] {
  return item.asserts.map((def, index) => {
    const found = run?.assertions?.[index];
    if (found?.selector !== def.selector) {
      return {
        label: def.label,
        selector: def.selector,
        expected: def.expected,
        actual: null,
        ok: null
      };
    }
    return {
      label: def.label,
      selector: def.selector,
      expected: def.expected,
      actual: found.actual,
      ok: found.ok
    };
  });
}

/** 视觉卡自己出的问题：裂图、缺基线、执行中断 */
function visualProblemOf(item: VisualCaseView, run: VisualRunView | undefined): string | null {
  if (item.shot === 'none' || run === undefined) return null;
  const status = run.visualStatus ?? run.status;
  if (status !== 'error' && status !== 'missing' && status !== 'orphan') return null;
  return run.message ?? null;
}

/** 断言结论：全过、有失败、没跑过 */
function assertToneOf(rows: readonly AssertRow[]): 'pass' | 'error' | 'idle' {
  if (rows.some(row => row.ok === false)) return 'error';
  if (rows.some(row => row.ok === null)) return 'idle';
  return 'pass';
}

/** 一张截图：图在下、说明在上，空态是一块虚线框 */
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
      <figcaption className="testShotLabel">
        {label}
        {size === '—' ? null : <span className="testShotSize">{size}</span>}
      </figcaption>
      {src === null ? (
        <p className="testShotEmpty">{empty}</p>
      ) : (
        <div className="testShotFrame">
          <a className="testShotLink" href={src} target="_blank" rel="noreferrer" title="看原图">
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
          </a>
        </div>
      )}
    </figure>
  );
}

/** 用例详情弹窗入参 */
export interface CaseDialogProps {
  /** 用例 */
  readonly item: VisualCaseView;
  /** 该用例本次结果 */
  readonly run: VisualRunView | undefined;
  /** 是否有别的用例在跑 */
  readonly busy: boolean;
  /** 关闭弹窗 */
  onClose(): void;
  /** 跑这一条 */
  onRun(): void;
  /** 用这次结果批准基线 */
  onApprove(): void;
}

/** 用例详情弹窗 */
export function CaseDialog({
  item,
  run,
  busy,
  onClose,
  onRun,
  onApprove
}: CaseDialogProps): ReactNode {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const scale = run?.scale ?? 1;
  const rows = assertRowsOf(item, run);
  const overall = overallBadgeOf(item, run, rows);
  const visualProblem = visualProblemOf(item, run);
  const sources = {
    baseline: run?.baseline !== undefined ? sourceOf(run, run.baseline) : baselineHref(item),
    actual: sourceOf(run, run?.actual),
    diff: sourceOf(run, run?.diff)
  };
  const widths = {
    baseline: cssWidthOf(run?.baselineSize, scale),
    actual: cssWidthOf(run?.actualSize, scale)
  };
  const hasVisualFacts = run?.diffPixels !== undefined || run?.baselineSize !== undefined;
  const approveHint =
    item.expect === 'mismatch' ? '自检用例不参与批准。' : '批准会用本次截图覆盖基线。';

  return (
    <div
      className="testDialogOverlay"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="testDialog" role="dialog" aria-modal="true" aria-label={item.title}>
        <header className="testDialogHead">
          <div className="testDialogHeading">
            <p className="testDialogId">
              <span className="testDialogDot" data-status={overall.tone} />
              <span className="testDialogIdText">{item.id}</span>
            </p>
            <h2 className="testDialogTitle">{item.title}</h2>
            <code className="testDialogAssign">
              <span className="testDialogAssignKey">{item.group}</span>
              <span className="testDialogAssignColon">：</span>
              <span className="testDialogAssignValue">{item.case}</span>
            </code>
          </div>
          <div className="testDialogSide">
            <span className="testBadge" data-status={overall.tone}>
              {overall.text}
            </span>
            <button
              type="button"
              className="testDialogClose"
              onClick={onClose}
              aria-label="关闭"
              title="关闭"
            >
              ×
            </button>
          </div>
        </header>
        <div className="testDialogBody">
          <section className="testPanel">
            <div className="testPanelHead">
              <h3>视觉回归</h3>
              <span className="testPanelNote">
                {item.shot === 'none' ? '只看断言' : SHOT_TEXT[item.shot]}
              </span>
            </div>
            {item.shot === 'none' ? (
              <p className="testPanelEmpty">这条用例不比对截图，只看下面几条断言。</p>
            ) : (
              <div className="testGallery">
                <Shot
                  label="基准图"
                  src={sources.baseline}
                  width={widths.baseline}
                  size={run?.baselineSize === undefined ? '—' : sizeText(run.baselineSize, scale)}
                  empty={item.hasBaseline ? '执行后显示' : '还没有基线'}
                />
                <Shot
                  label="本次截图"
                  src={sources.actual}
                  width={widths.actual}
                  size={run?.actualSize === undefined ? '—' : sizeText(run.actualSize, scale)}
                  empty="执行后显示"
                />
                <Shot
                  label="差异图"
                  src={sources.diff}
                  width={widths.actual}
                  size={run?.actualSize === undefined ? '—' : sizeText(run.actualSize, scale)}
                  empty="还没比对基线"
                />
              </div>
            )}
            {hasVisualFacts ? (
              <ul className="testFacts">
                <li>
                  <span>差异像素</span>
                  <b>{run?.diffPixels ?? 0}</b>
                </li>
                <li>
                  <span>差异占比</span>
                  <b>{`${((run?.diffRatio ?? 0) * 100).toFixed(2)}%`}</b>
                </li>
                <li>
                  <span>阈值</span>
                  <b>{`${item.threshold.pixel} · ${(item.threshold.ratio * 100).toFixed(2)}%`}</b>
                </li>
              </ul>
            ) : null}
            {visualProblem === null ? null : <p className="testProblem">{visualProblem}</p>}
          </section>
          <section
            className="testPanel"
            data-state={assertToneOf(rows) === 'error' ? 'bad' : undefined}
          >
            <div className="testPanelHead">
              <h3>断言</h3>
              <span className="testPanelNote">
                {item.asserts.length === 0 ? '只看截图' : `共 ${item.asserts.length} 条`}
              </span>
            </div>
            {item.asserts.length === 0 ? (
              <p className="testPanelEmpty">这条用例只比对截图，不设行为断言。</p>
            ) : (
              <div className="testAssertList">
                {rows.map(row => {
                  const tone = row.ok === null ? 'none' : String(row.ok);
                  return (
                    <div
                      className="testAssertRow"
                      data-ok={tone}
                      key={`${row.selector}-${row.label}`}
                    >
                      <span className="testAssertMark" data-ok={tone} aria-hidden="true">
                        {row.ok === null ? '–' : row.ok ? '✓' : '✗'}
                      </span>
                      <span className="testAssertLabel">{row.label}</span>
                      <span className="testAssertCheck">
                        <code>{row.selector}</code>
                        <span className="testAssertArrow" aria-hidden="true">
                          →
                        </span>
                        <span className="testAssertExpect">{row.expected}</span>
                        {run === undefined ? null : (
                          <span className="testAssertActual" data-ok={tone}>
                            {row.actual === null ? '未执行' : `实测 ${row.actual}`}
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            {run === undefined ? null : (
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
            )}
          </section>
        </div>
        <footer className="testActions">
          <button
            type="button"
            className="testDialogButton"
            onClick={() => {
              void navigator.clipboard.writeText(item.id);
            }}
          >
            复制用例 ID
          </button>
          <span className="testActionHint">{approveHint}</span>
          <span className="testSpacer" />
          <button
            type="button"
            className="testDialogButton"
            disabled={
              item.expect === 'mismatch' || run === undefined || busy || run.actual === undefined
            }
            onClick={onApprove}
            title={item.expect === 'mismatch' ? '自检用例的基线不允许在这里批准' : undefined}
          >
            {item.expect === 'mismatch' ? '自检用例不可批准' : '批准为基线'}
          </button>
          <button
            type="button"
            className="testDialogButton"
            data-tone="primary"
            disabled={busy}
            onClick={onRun}
          >
            {run === undefined ? '开始执行' : '再跑一次'}
          </button>
        </footer>
      </section>
    </div>
  );
}
