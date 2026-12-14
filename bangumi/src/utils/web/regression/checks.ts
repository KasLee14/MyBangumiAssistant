/**
 * 检查项结果映射
 *
 * 职责：把底层用例结果拆成断言、视觉、交互检查项的独立结论。
 * 边界：纯函数，不执行、不读写文件。
 */
import type {
  RegressionCheckResultView,
  RegressionCheckView,
  RegressionStatus,
  VisualRunView
} from '@bgm/contract';

import { blocked } from '../interaction/history.js';
import { toInteractionRun, type InteractionCaseResult } from '../interaction/index.js';

/** 一条检查项的结论 */
interface Verdict {
  /** 状态 */
  status: RegressionStatus;
  /** 失败或阻塞说明 */
  message?: string;
}

/** 视觉断言结论：断言失败不影响像素结论 */
function assertionVerdict(run: VisualRunView): Verdict {
  const results = run.assertions;
  if (results === undefined || results.length === 0)
    return {
      status: 'blocked',
      message: run.message ?? '执行没有产出断言结果，先确认页面能打开。'
    };
  const first = results.find(item => !item.ok);
  if (first === undefined) return { status: 'ok' };
  return {
    status: 'fail',
    message: '断言未通过：' + first.selector + ' 期望 ' + first.expected + '，实际 ' + first.actual
  };
}

/** 视觉结论：缺基线与执行失败都按阻塞处理，不当作通过 */
function visualVerdict(run: VisualRunView): Verdict {
  switch (run.visualStatus) {
    case 'pass':
      return { status: 'ok' };
    case 'changed': {
      const ratio =
        run.diffRatio === undefined ? '' : '差异占比 ' + (run.diffRatio * 100).toFixed(2) + '%';
      const note = run.message ?? ratio;
      return { status: 'fail', ...(note === '' ? {} : { message: note }) };
    }
    case 'orphan':
      return { status: 'fail', message: run.message ?? '基线在，本次没有产出截图。' };
    case 'missing':
      return { status: 'blocked', message: run.message ?? '还没有基线图；批准后才会参与比对。' };
    case 'error':
      return { status: 'blocked', message: run.message ?? '执行失败，没有产出可比对的截图。' };
    default:
      return { status: 'blocked', message: run.message ?? '执行没有返回视觉结论。' };
  }
}

/** 交互结论 */
function interactionVerdict(result: InteractionCaseResult): Verdict {
  if (result.ok) return { status: 'ok' };
  const message = result.message ?? '';
  return {
    status: blocked(message) ? 'blocked' : 'fail',
    ...(message === '' ? {} : { message })
  };
}

/** 视觉用例的一条检查项结果 */
export function visualCheckResult(
  check: RegressionCheckView,
  run: VisualRunView,
  at: number
): RegressionCheckResultView {
  const verdict = check.kind === 'visual' ? visualVerdict(run) : assertionVerdict(run);
  return {
    checkId: check.id,
    caseId: check.caseId,
    kind: check.kind,
    status: verdict.status,
    ms: run.durationMs,
    at,
    ...(verdict.message === undefined ? {} : { message: verdict.message }),
    steps: [],
    visual: run
  };
}

/** 交互用例的一条检查项结果 */
export function interactionCheckResult(
  check: RegressionCheckView,
  result: InteractionCaseResult,
  at: number
): RegressionCheckResultView {
  const verdict = interactionVerdict(result);
  return {
    checkId: check.id,
    caseId: check.caseId,
    kind: check.kind,
    status: verdict.status,
    ms: result.ms,
    at,
    ...(verdict.message === undefined ? {} : { message: verdict.message }),
    steps: toInteractionRun(result).steps
  };
}
