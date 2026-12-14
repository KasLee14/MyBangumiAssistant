/**
 * 全量回归出口
 *
 * 职责：给出用例目录与场景映射、批次报告读取、示例图与执行入口。
 * 边界：HTTP 与页面地址由调用方给；模块只做本地读写与编排。
 */
export { hasScene, regressionCatalog, sceneImage, scenePath, sceneRoot } from './catalog.js';
export { listReports, newReportId, progress, readReport, writeReport } from './reports.js';
export { regressionResults } from './results.js';
export { runFullRegression, planChecks, runRegressionCases, runRegressionChecks } from './run.js';
export type { RegressionPlan } from './run.js';
export { auditScenarios, buildScenarios } from './scenarios.js';
export type { ScenarioAuditInput, ScenarioIssue, ScenarioIssueKind } from './scenarios.js';
export type { InteractionRunOptions } from '../interaction/index.js';
