/**
 * 页面稳定选择器
 *
 * 职责：测试页与预览容器的选择器只在这里定义一次。
 * 边界：只管页面结构契约，不含业务数据与断言。
 */

/** 页面上的稳定选择器；改前端时这里一起改。 */
export const DOM = {
  /** 组件实验室预览容器 */
  preview: '[data-lab-preview]',
  /** 模板工作台的预览容器 */
  templatePreview: '[data-template-preview]',
  /** 原始载荷文本框 */
  raw: '[data-lab-raw]',
  /** 原始载荷展开钮 */
  rawToggle: '[data-lab-raw-toggle]'
} as const;
