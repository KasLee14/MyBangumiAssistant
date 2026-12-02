/**
 * 评估能力出口
 *
 * 职责：把用例清单、断言判定、执行器与回放数据收在一个入口。
 * 边界：不持有状态；每次调用都从用例数据重新投影。
 */
export { EVAL_CASES, CHECK_LABELS, evalCatalog, toView, type EvalCaseDef, type EvalCheckDef } from './cases.js';
export { runChecks, pick, type CheckContext } from './checks.js';
export { budgetRows, METRIC_LABELS } from './budgets.js';
export {
  runToolCase, runTurnCase, EVAL_TIMEOUT_MS,
  type EvalRunOptions, type TurnRunner, type TurnOutcome,
} from './run.js';
export { FIXTURES, type FixtureRoute } from './fixtures.js';
