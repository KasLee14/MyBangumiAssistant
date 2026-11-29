/**
 * 工具管理页类型
 *
 * 职责：定义参数行的展示形状。
 * 边界：不定义协议类型，协议从宿主转发。
 */

/** 一个参数行 */
export interface ToolParameterRow {
  /** 参数名 */
  name: string;
  /** 类型摘要 */
  type: string;
  /** 是否必填 */
  required: boolean;
  /** 参数说明 */
  description: string;
  /** 默认值摘要 */
  defaultValue?: string;
}
