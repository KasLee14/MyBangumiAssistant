/**
 * 交互回归出口
 *
 * 职责：导出用例、执行器与结果类型。
 * 边界：CLI 与后续界面都只从这里取。
 */
export { INTERACTION_CASES } from './cases.js';
export { runInteractionCase, runInteractionCases } from './run.js';
export { interactionCatalog, toInteractionRun } from './views.js';
export type {
  InteractionCase,
  InteractionCaseResult,
  InteractionRunOptions,
  InteractionStep,
  InteractionStepResult
} from './types.js';
