/**
 * 全量回归出口
 *
 * 职责：给出用例目录、批次报告读取、示例图与执行入口。
 * 边界：HTTP 与页面地址由调用方给；模块只做本地读写与编排。
 */
export { hasScene, regressionCatalog, sceneImage, scenePath, sceneRoot } from './catalog.js';
export { listReports, newReportId, progress, readReport, writeReport } from './reports.js';
export { runFullRegression, runRegressionCases } from './run.js';
export type { InteractionRunOptions } from '../interaction/index.js';
