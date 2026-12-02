/**
 * 测试台浮标的拖动计算
 *
 * 职责：转发共享浮标几何，并保留测试台的三段占比换算。
 * 边界：纯函数；事件绑定与状态在浮窗组件。
 */
export * from '../../../components/dock/geometry';

/** 三段占比：总时长为 0 时全部给 0，避免 NaN 宽度 */
export function sharesOf(thinking: number, tool: number, model: number): { thinking: number; tool: number; model: number } {
  const total = thinking + tool + model;
  if (!(total > 0)) return { thinking: 0, tool: 0, model: 0 };
  return { thinking: thinking / total, tool: tool / total, model: model / total };
}
