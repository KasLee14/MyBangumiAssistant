/**
 * 回归契约
 *
 * 职责：用例目录、执行结果与批次报告的共享形状。
 * 边界：只放类型与固定输入；用例数据与执行在宿主。
 */
import type { InteractionStepView } from './interaction.js';
import type { ToolResultKind } from './tool-results.js';

/** 主路径固定输入 */
export const REGRESSION_INPUTS = {
  subject_search: { keyword: '轻音少女', subject_type: 2 },
  subject_browse: { subject_type: 2, year: 2024 },
  character_search: { keyword: '平沢唯' },
  person_search: { keyword: '豊崎愛生' },
  releases: { query: '葬送的芙莉莲', limit: 5 },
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

/** 回归用例清单 */
export interface RegressionCatalogView {
  /** 全部用例，按执行顺序 */
  cases: readonly RegressionCaseView[];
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
