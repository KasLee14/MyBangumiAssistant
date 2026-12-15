/**
 * 路径常量
 *
 * 职责：给出全应用页面路径的唯一字面量来源。
 * 边界：不含拼接函数与动态段。
 */
/** 页面级路径 */
export const PATH = {
  home: '/',
  tools: '/tools',
  agent: '/agent',
  test: '/test'
} as const;
