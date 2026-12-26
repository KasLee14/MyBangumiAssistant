/**
 * 回归契约
 *
 * 职责：用例目录、执行结果与批次报告的共享形状。
 * 边界：只放类型与固定输入；用例数据与执行在宿主。
 */
import type { InteractionStepView } from './interaction.js';
import type { ToolResultKind } from './tool-results.js';
import type { VisualRunView } from './visual.js';

/** 主路径固定输入 */
export const REGRESSION_INPUTS = {
  subject_search: { keyword: '轻音少女', subject_type: 2 },
  subject_browse: { subject_type: 2, year: 2024 },
  character_search: { keyword: '平沢唯' },
  person_search: { keyword: '豊崎愛生' },
  releases: { bgmId: 1424, episode: 1, limit: 5 },
  calendar: { weekday: 1, limit: 5 },
  subject_details: { entity: 'subject', id: 1424 },
  character_details: { entity: 'character', id: 12345 },
  person_details: { entity: 'person', id: 13565 },
  episode_details: { entity: 'episode', id: 1024 },
  subject_relations: { source_type: 'subject', source_id: 1424, kind: 'relations' },
  subject_characters: { source_type: 'subject', source_id: 1424, kind: 'characters' },
  subject_persons: { source_type: 'subject', source_id: 1424, kind: 'persons' },
  episodes: { source_type: 'subject', source_id: 1424, kind: 'episodes' },
  person_subjects: { source_type: 'person', source_id: 13565, kind: 'subjects' },
  person_characters: { source_type: 'person', source_id: 13565, kind: 'characters' },
  subject_comments: { subject_id: 1424, limit: 10 },
  user_collections: { username: 'sai', limit: 5 }
} as const satisfies Record<ToolResultKind, Record<string, unknown>>;

/** 用例品类：模板交互、样本回放、真实请求、用户流程、视觉用例 */
export type RegressionCategory = 'mock' | 'replay' | 'live' | 'flow' | 'visual';

/** 一条用例的结论 */
export type RegressionStatus = 'ok' | 'fail' | 'blocked' | 'todo';

/** 一条回归用例的公开事实 */
export interface RegressionCaseView {
  /** 稳定标识 */
  id: string;
  /** 所属品类 */
  category: RegressionCategory;
  /** 聚合键：业务组件种类或模板 id */
  groupId: string;
  /** 聚合维度：业务组件或模板 */
  scope: 'component' | 'template';
  /** 中文标题 */
  label: string;
  /** 场景说明 */
  note: string;
  /** 验证步骤文案 */
  steps: readonly string[];
  /** 输入参数 */
  args: Record<string, unknown>;
  /** 是否已有场景示例图 */
  hasScene: boolean;
}

/** 模块类别：模板、业务组件、用户流程 */
export type RegressionModuleKind = 'template' | 'component' | 'flow' | 'page';

/** 检查项类别：DOM 断言、像素视觉、页面交互 */
export type RegressionCheckKind = 'assertion' | 'visual' | 'interaction';

/** 数据来源：固定样本、样本回放、真实请求、真实会话 */
export type RegressionSource = 'sample' | 'replay' | 'live' | 'flow';

/** 检查项里的一步：一个用户动作或一种渲染状态 */
export interface RegressionCheckStepView {
  /** 动作或状态说明 */
  action: string;
  /** 观察点，逐条可复验 */
  points: readonly string[];
  /** 该步对应执行结果里的最后一个动作索引；省略时按序号对应 */
  detailAt?: number;
}

/** 场景下的一个检查项，与原始用例可追溯 */
export interface RegressionCheckView {
  /** 稳定标识，形如 `<原始用例 ID>#<类别>` */
  id: string;
  /** 检查类别 */
  kind: RegressionCheckKind;
  /** 用户可读标题 */
  title: string;
  /** 数据来源 */
  source: RegressionSource;
  /** 原始执行用例 ID */
  caseId: string;
  /** 视觉用例所属前端组件；视觉与视觉断言检查才有 */
  component?: string;
  /** 业务步骤与观察点 */
  steps: readonly RegressionCheckStepView[];
}

/** 一个业务场景：模块下只出现一次 */
export interface RegressionScenarioView {
  /** 稳定标识，形如 `<模块类别>:<模块键>:<场景键>` */
  id: string;
  /** 所属模块标识 */
  moduleId: string;
  /** 模块类别 */
  moduleKind: RegressionModuleKind;
  /** 模块键：模板 id、组件结果种类或 workbench */
  moduleKey: string;
  /** 场景中文名 */
  label: string;
  /** 场景说明 */
  note: string;
  /** 场景数据来源，可同时有固定样本与样本回放 */
  sources: readonly RegressionSource[];
  /** 检查项，按断言、视觉、交互排序 */
  checks: readonly RegressionCheckView[];
  /** 场景示例图对应的原始用例 ID；没有示例图时省略 */
  sceneCaseId?: string;
  /** 场景级输入参数 */
  args: Record<string, unknown>;
}

/** 独立登记的验收规则 */
export interface RegressionRuleView {
  /** 规则标识 */
  id: string;
  /** 业务分组 */
  group: string;
  /** 归属对象 */
  objectId: string;
  /** 场景键 */
  scenario: string;
  /** 预期说明 */
  title: string;
  /** 需求出处 */
  source: string;
  /** 规则类型 */
  layer: string;
  /** 关联用例 */
  caseIds: string[];
}

/** 回归用例清单：原始用例与场景映射并存 */
export interface RegressionCatalogView {
  /** 独立覆盖范围 */
  rules: readonly RegressionRuleView[];
  /** 全部原始用例，按执行顺序 */
  cases: readonly RegressionCaseView[];
  /** 全部场景，按模块与登记顺序 */
  scenarios: readonly RegressionScenarioView[];
}

/** 一条用例的执行结果快照 */
export interface RegressionResultView {
  /** 用例 ID */
  caseId: string;
  /** 所属品类 */
  category: RegressionCategory;
  /** 聚合键 */
  groupId: string;
  /** 执行时的中文标题 */
  label: string;
  /** 结论 */
  status: RegressionStatus;
  /** 耗时 */
  ms: number;
  /** 完成时间 */
  at: number;
  /** 失败说明 */
  message?: string;
  /** 逐步骤结果 */
  steps: readonly InteractionStepView[];
  /** 执行时的场景快照 */
  scene?: RegressionScenarioView;
  /** 场景 ID；旧报告没有这个字段 */
  scenarioId?: string;
  /** 这条用例覆盖的检查项；旧报告没有这个字段 */
  checkIds?: readonly string[];
  /** 视觉产物引用；视觉用例才有 */
  visual?: VisualRunView;
}

/** 一次检查项执行结果 */
export interface RegressionCheckResultView {
  /** 检查项 ID */
  checkId: string;
  /** 原始用例 ID */
  caseId: string;
  /** 检查类别 */
  kind: RegressionCheckKind;
  /** 结论 */
  status: RegressionStatus;
  /** 耗时 */
  ms: number;
  /** 完成时间 */
  at: number;
  /** 失败说明 */
  message?: string;
  /** 交互动作的逐步骤结果 */
  steps: readonly InteractionStepView[];
  /** 视觉产物引用 */
  visual?: VisualRunView;
}

/** 一次检查项执行响应 */
export interface RegressionCheckRunView {
  /** 逐检查项结果，与执行计划一致 */
  results: readonly RegressionCheckResultView[];
  /** 本次分发到的原始用例 ID，按去重后的执行顺序 */
  cases: readonly string[];
}

/** 恢复的检查项最近结果 */
export interface RegressionResultsView {
  /** 按检查项 ID 去重，取最近一次 */
  results: readonly RegressionCheckResultView[];
}

/** 一次全量回归的小结 */
export interface RegressionReportSummaryView {
  /** 批次 ID，同时是文件名 */
  id: string;
  /** 开始时间 */
  at: number;
  /** 整批耗时 */
  durationMs: number;
  /** 用例总数 */
  total: number;
  /** 通过数 */
  passed: number;
  /** 失败数 */
  failed: number;
  /** 阻塞数 */
  blocked: number;
}

/** 一次全量回归的完整快照 */
export interface RegressionReportView {
  /** 批次小结 */
  summary: RegressionReportSummaryView;
  /** 逐条结果，与执行顺序一致 */
  rows: readonly RegressionResultView[];
}

/** 批次清单 */
export interface RegressionReportListView {
  /** 按时间倒序 */
  reports: readonly RegressionReportSummaryView[];
}

/** 全量回归进度 */
export interface RegressionProgressView {
  /** 正在跑的用例；空闲时为 null */
  caseId: string | null;
  /** 已完成条数 */
  done: number;
  /** 本批总条数 */
  total: number;
  /** 是否还在跑 */
  running: boolean;
}
