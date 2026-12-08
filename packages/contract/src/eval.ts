/**
 * 评估契约
 *
 * 职责：用例、断言与运行结果的共享形状，宿主执行与浏览器展示同一份。
 * 边界：只放类型；用例数据与执行逻辑都在宿主。
 */
import type { TurnMetricsView } from './protocol.js';

/** 用例执行方式：直调工具，或驱动一整轮对话。 */
export type EvalMode = 'tool' | 'turn';

/**
 * 断言类型：只保留能机械判定的几种。
 *
 * 词汇对齐 Promptfoo 的 deterministic / trajectory 断言族，但只实现本项目用得到的：
 * 没有模型评分、没有语义相似度——那些判不准，也不该进回归门禁。
 */
export type EvalCheckType =
  | 'tool-used'
  | 'tool-not-used'
  | 'tool-count'
  | 'result-kind'
  | 'result-contains'
  | 'error-code'
  | 'duration-ms'
  | 'no-duplicate'
  | 'show-intent';

/** 一条断言：类型、期望值与上限。 */
export interface EvalCheckView {
  /** 断言类型 */
  type: EvalCheckType;
  /** 中文名，宿主生成，浏览器直接显示 */
  label: string;
  /** 期望值：工具名、结果种类、错误码或字段取值 */
  value?: string;
  /** 取值路径，例如 `data.0.name`；`result-contains` 用 */
  path?: string;
  /** 数值上限 */
  max?: number;
}

/** 一条用例的公开事实：浏览器展示与执行都只认这些。 */
export interface EvalCaseView {
  /** 稳定标识，同时是结果里回传的键 */
  id: string;
  /** 中文标题 */
  title: string;
  /** 执行方式 */
  mode: EvalMode;
  /** 目标工具；`turn` 用例也填它，作为列表分组的主工具 */
  tool?: string;
  /** 目标工具的中文名，列表分组标题用 */
  toolTitle?: string;
  /** 列表分类；缺省回退主工具 */
  group?: string;
  /** 工具参数 */
  args?: Record<string, unknown>;
  /** 整轮用例的输入脚本：按顺序提交，一轮一次 */
  turns?: string[];
  /** 单轮输入；`turns` 缺省时等价于只有它一轮 */
  input?: string;
  /** 回放数据名；省略表示打真实上游 */
  fixture?: string;
  /** 指标验收标准；缺省表示只观测不判定 */
  budgets?: EvalBudgets;
  /** 验收表的空表：执行前先让标准可见，实测列为 null */
  metricRows?: EvalMetricRowView[];
  /** 断言清单 */
  checks: EvalCheckView[];
  /** 用例说明 */
  note?: string;
}

/**
 * 指标验收标准：每项一个上限，缺省表示这一项只观测。
 *
 * 按用例单独配：单轮搜索与两轮追问的合理耗时本来就不同，统一阈值只会逼着人放宽到
 * 谁都不敏感。
 */
export interface EvalBudgets {
  /** 各轮墙钟合计 */
  totalMs?: number;
  /** 思考区间合计 */
  thinkingMs?: number;
  /** 工具区间合计 */
  toolMs?: number;
  /** 工具调用次数合计 */
  toolCalls?: number;
  /** 助手步数合计 */
  steps?: number;
  /** 各轮首 token 延迟均值 */
  firstTokenMs?: number;
}

/** 验收表里的指标键 */
export type EvalMetricKey =
  'totalMs' | 'thinkingMs' | 'toolMs' | 'toolCalls' | 'steps' | 'firstTokenMs';

/** 验收表的一行：标准与实测并列，浏览器只渲染 */
export interface EvalMetricRowView {
  /** 指标键 */
  key: EvalMetricKey;
  /** 中文名 */
  label: string;
  /** 标准上限；null 表示只观测 */
  limit: number | null;
  /** 实测值；没有数据时 null */
  actual: number | null;
  /** 是否达标；没有标准时恒 true */
  ok: boolean;
}

/** 流程里的一步：弹窗按它画出「输入 → 思考 → 工具 → 回答」的序列。 */
export interface EvalStepView {
  /** 步骤类型 */
  kind: 'input' | 'reasoning' | 'tool' | 'answer';
  /** 步骤标题，例如「思考」「搜索作品」「回答」 */
  title: string;
  /** 一行摘要：工具参数或回答首句 */
  summary: string;
  /** 该步耗时；输入与首步为 0 */
  ms: number;
  /** 是否出错 */
  state: 'ok' | 'error';
}

/** 一轮的执行结果。 */
export interface EvalTurnResultView {
  /** 第几轮，从 1 开始 */
  index: number;
  /** 本轮输入 */
  input: string;
  /** 本轮终态 */
  status: 'done' | 'aborted' | 'error';
  /** 本轮指标；中断或出错时可能为 null */
  metrics: TurnMetricsView | null;
  /** 本轮步骤序列 */
  steps: EvalStepView[];
}

/** 一条断言的判定结果。 */
export interface EvalCheckResultView {
  /** 断言类型 */
  type: EvalCheckType;
  /** 中文名 */
  label: string;
  /** 是否通过 */
  ok: boolean;
  /** 期望的可读描述 */
  expected: string;
  /** 实际的可读描述 */
  actual: string;
}

/** 一次执行的完整结果。 */
export interface EvalRunView {
  /** 用例 ID */
  caseId: string;
  /** 用例标题 */
  title: string;
  /** 执行方式 */
  mode: EvalMode;
  /** 终态；`skipped` 只发生在整轮用例遇到忙碌会话时 */
  status: 'pass' | 'fail' | 'error' | 'skipped';
  /** 执行耗时 */
  durationMs: number;
  /** 工具名；`turn` 用例省略 */
  tool?: string;
  /** 结果种类 */
  resultKind?: string;
  /** 错误码 */
  errorCode?: string;
  /** 每轮结果；`tool` 用例为空数组 */
  turns: EvalTurnResultView[];
  /** 指标验收表；`tool` 用例为空数组 */
  rows: EvalMetricRowView[];
  /** 断言结果 */
  checks: EvalCheckResultView[];
  /** 失败说明或跳过原因 */
  message?: string;
  /** 整轮用例最近一轮的分段指标 */
  metrics?: TurnMetricsView;
}

/** 一次执行的进度快照：执行中轮询它，逐轮长出已完成的部分。 */
export interface EvalProgressView {
  /** 正在跑或最近跑过的用例；没有执行过时为 null */
  caseId: string | null;
  /** 是否还在跑 */
  running: boolean;
  /** 已完成的轮次 */
  turns: EvalTurnResultView[];
}

/** 用例清单。 */
export interface EvalCatalogView {
  /** 全部用例，按工具分组顺序排列 */
  cases: EvalCaseView[];
}
