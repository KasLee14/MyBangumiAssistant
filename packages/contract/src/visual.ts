/**
 * 视觉回归契约
 *
 * 职责：用例、执行进度与判定结果的共享形状，宿主执行与浏览器展示同一份。
 * 边界：只放类型；用例数据与执行逻辑都在宿主。
 */

/** 截图目标：预览元素、整视口、整文档，或纯行为用例不截图 */
export type VisualShotTarget = 'preview' | 'viewport' | 'document' | 'none';

/** 用例期望：正常要求与基线一致，自检要求有差异 */
export type VisualExpectation = 'match' | 'mismatch';

/** 一条行为断言的公开事实：查什么、查谁、要什么结果。 */
export interface VisualAssertView {
  /** 一句话说明这条断言查什么 */
  label: string;
  /** 选择器 */
  selector: string;
  /** 期望值的可读形式 */
  expected: string;
}

/**
 * 一条用例的判定状态。
 *
 * 词汇对齐 reg-cli 的四类结果，另加 `error` 表示执行本身失败（浏览器起不来、选择器等不到）。
 */
export type VisualStatus = 'pass' | 'changed' | 'missing' | 'orphan' | 'error';

/** 判定阈值：单像素感知差、差异占比、是否要求同尺寸。 */
export interface VisualThresholdView {
  /** 单像素 YIQ 感知差容限，0 严格、1 最松 */
  pixel: number;
  /** 差异像素占比上限 */
  ratio: number;
  /** 尺寸不同是否直接判失败 */
  sameSize: boolean;
}

/** 一张图的像素尺寸。 */
export interface VisualSizeView {
  /** 宽 */
  width: number;
  /** 高 */
  height: number;
}

/** 一条视觉用例的公开事实：浏览器展示与执行都只认这些。 */
export interface VisualCaseView {
  /** 稳定标识，同时是基线文件名 */
  id: string;
  /** 中文标题 */
  title: string;
  /** 场景名，列表叶子文案 */
  label: string;
  /** 场景类别，列表分组键 */
  group: string;
  /** 所属前端组件，基线分组键 */
  component: string;
  /** 结果种类 */
  kind: string;
  /** 边界状态 */
  case: string;
  /** 截图目标 */
  shot: VisualShotTarget;
  /** 判定阈值 */
  threshold: VisualThresholdView;
  /** 是否已有基线 */
  hasBaseline: boolean;
  /** 期望：正常用例要求一致，自检用例要求有差异 */
  expect: VisualExpectation;
  /** 行为断言；不设断言时为空数组 */
  asserts: VisualAssertView[];
  /** 用例说明 */
  note?: string;
}

/** 一个组件下的用例组。 */
export interface VisualGroupView {
  /** 组件名 */
  component: string;
  /** 组内用例 */
  cases: VisualCaseView[];
}

/** 用例清单。 */
export interface VisualCatalogView {
  /** 按组件分组的全部用例 */
  groups: VisualGroupView[];
}

/** 一次执行里的一步。 */
export interface VisualStepView {
  /** 步骤标题 */
  title: string;
  /** 一行摘要 */
  summary: string;
  /** 该步耗时 */
  ms: number;
  /** 是否出错 */
  state: 'ok' | 'error';
  /** 该步截图名；没有截图时省略 */
  shot?: string;
}

/** 一条行为断言的结果。 */
export interface VisualAssertResult {
  /** 选择器 */
  selector: string;
  /** 是否通过 */
  ok: boolean;
  /** 期望值 */
  expected: string;
  /** 实际值 */
  actual: string;
}

/** 一次执行的完整结果。 */
export interface VisualRunView {
  /** 用例 ID */
  caseId: string;
  /** 产物目录名，取截图与差异图时带上 */
  runId: string;
  /** 判定状态 */
  status: VisualStatus;
  /** 视觉结论；断言失败不影响它 */
  visualStatus?: VisualStatus;
  /** 执行耗时 */
  durationMs: number;
  /** 截图时的设备像素比；详情按它折算 CSS 尺寸 */
  scale: number;
  /** 该用例的期望 */
  expected: VisualExpectation;
  /** 行为断言结果；没有断言时省略 */
  assertions?: VisualAssertResult[];
  /** 基线图名 */
  baseline?: string;
  /** 本次截图名 */
  actual?: string;
  /** 差异图名 */
  diff?: string;
  /** 差异像素数 */
  diffPixels?: number;
  /** 差异像素占比 */
  diffRatio?: number;
  /** 基线尺寸 */
  baselineSize?: VisualSizeView;
  /** 本次尺寸 */
  actualSize?: VisualSizeView;
  /** 步骤序列 */
  steps: VisualStepView[];
  /** 失败说明 */
  message?: string;
}

/** 一次执行的进度快照：执行中轮询它，逐条长出已完成的部分。 */
export interface VisualProgressView {
  /** 正在跑或最近跑过的用例；没有执行过时为 null */
  caseId: string | null;
  /** 是否还在跑 */
  running: boolean;
  /** 已完成的结果 */
  runs: VisualRunView[];
}

/** 一份记录里的一条用例。 */
export interface VisualRecordCaseView {
  /** 用例 ID */
  caseId: string;
  /** 中文标题 */
  title: string;
  /** 场景分组 */
  group: string;
  /** 所属组件 */
  component: string;
  /** 模板 id；组件用例省略 */
  template?: string;
  /** 是否达标：自检用例要求判有差异 */
  passed: boolean;
  /** 这条用例的完整结论 */
  run: VisualRunView;
}

/** 记录里一个模板或组件的小计。 */
export interface VisualRecordGroupView {
  /** 分组键：模板 id 或组件名 */
  key: string;
  /** 归到模板还是组件 */
  kind: 'template' | 'component';
  /** 组内条数 */
  total: number;
  /** 达标条数 */
  passed: number;
  /** 没达标条数 */
  failed: number;
}

/** 一份记录的摘要：列表用，不含逐条结论。 */
export interface VisualRecordSummaryView {
  /** 记录 ID */
  id: string;
  /** 开始时间，ISO 字符串 */
  at: string;
  /** 整批耗时 */
  durationMs: number;
  /** 用例总数 */
  total: number;
  /** 达标条数 */
  passed: number;
  /** 没达标条数 */
  failed: number;
  /** 按模板与组件分的小计 */
  groups: VisualRecordGroupView[];
}

/** 一份完整记录：摘要加逐条结论。 */
export interface VisualRecordView {
  /** 摘要 */
  summary: VisualRecordSummaryView;
  /** 逐条结论，与执行顺序一致 */
  cases: VisualRecordCaseView[];
}

/** 记录清单。 */
export interface VisualRecordListView {
  /** 按时间倒序的记录 */
  records: VisualRecordSummaryView[];
}
