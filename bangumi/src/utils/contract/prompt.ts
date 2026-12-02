/**
 * 提示词契约
 *
 * 职责：提示词的最小形状：一段、一条动态规则与整套配置。
 * 边界：只放类型；渲染在 utils/text，文案与组装在 src/prompt。
 */

/** 一段提示词：tag 同时是 XML 标签名与段的身份。 */
export interface PromptSection {
  /** 小写蛇形标签名，如 tool_routing */
  readonly tag: string;
  /** 标签内正文，不含标签本身 */
  readonly text: string;
}

/** 结果驱动的动态段：只在命中工具时追加。 */
export interface PromptNoteRule {
  /** 小写蛇形标签名，如 search_page_note */
  readonly tag: string;
  /** 触发该规则的工具名 */
  readonly tool: string;
  /** 人读条件，工具页与提示词页直接展示 */
  readonly condition: string;
  /** 机器判定：字段点路径与目标值 */
  readonly when: { readonly field: string; readonly equals: unknown };
  /** 从已解包的工具结果生成正文；空串表示不追加 */
  readonly text: (result: Record<string, unknown>) => string;
}

/** 一个工具的调用约定：数据口径、展示补充与一条合法示例。 */
export interface ToolContract {
  /** 小写蛇形标签名，如 search_contract */
  readonly tag: string;
  /** 数据口径：结果字段怎么读、哪些不能推断；每项渲染成一行 */
  readonly readings: readonly string[];
  /** 展示补充：怎么用视图标记；结果种类与视图名由工具声明自动列出 */
  readonly display: string;
  /** 一条合法调用参数，入口按工具 schema 校验 */
  readonly example: Readonly<Record<string, unknown>>;
}

/** 一套提示词配置：常驻段、工具契约与动态段。 */
export interface PromptConfig {
  /** 常驻系统段：数组顺序即渲染顺序 */
  readonly system: readonly PromptSection[];
  /** 工具名到调用约定的映射 */
  readonly tool: Readonly<Record<string, ToolContract>>;
  /** 结果驱动的动态段 */
  readonly notes: readonly PromptNoteRule[];
}
