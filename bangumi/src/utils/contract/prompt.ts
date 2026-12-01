/**
 * 提示词段契约
 *
 * 职责：一段提示词的形状：XML 标签名与标签内正文。
 * 边界：只放类型；渲染在 utils/text，文案在 src/prompt。
 */

/** 一段提示词：tag 同时是 XML 标签名与段的身份。 */
export interface PromptSection {
  /** 小写蛇形标签名，如 tool_routing */
  readonly tag: string;
  /** 标签内正文，不含标签本身 */
  readonly text: string;
}
