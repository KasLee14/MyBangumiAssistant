/**
 * 交互回归契约
 *
 * 职责：交互用例、步骤结果与执行的共享形状。
 * 边界：只放类型；用例数据与执行逻辑都在宿主。
 */

/** 一条交互用例的公开事实。 */
export interface InteractionCaseView {
  /** 稳定标识 */
  id: string;
  /** 所属模板 id */
  template: string;
  /** 数据路径 */
  mode?: 'mock' | 'replay' | 'live' | 'flow';
  /** 对应的业务要求 */
  rule?: string;
  /** 中文标题 */
  label: string;
  /** 用例说明 */
  note: string;
  /** 步骤文案，按执行顺序 */
  steps: readonly string[];
}

/** 一条用例的清单。 */
export interface InteractionCatalogView {
  /** 当前模板的用例 */
  cases: readonly InteractionCaseView[];
}

/** 一个动作的结果。 */
export interface InteractionStepView {
  /** 动作说明 */
  label: string;
  /** 是否通过 */
  ok: boolean;
  /** 关键步骤截图 */
  image?: string;
  /** 实际结果或失败原因 */
  detail: string;
  /** 耗时 */
  ms: number;
}

/** 一条交互用例的结果。 */
export interface InteractionRunView {
  /** 用例 ID */
  caseId: string;
  /** 是否全部动作通过 */
  ok: boolean;
  /** 总耗时 */
  ms: number;
  /** 逐动作结果 */
  steps: readonly InteractionStepView[];
  /** 失败说明 */
  message?: string;
}

/** 回归执行记录 */
export interface InteractionRecordView extends InteractionRunView {
  /** 完成时间 */
  at: number;
  /** 上游环境不可用 */
  blocked: boolean;
}
