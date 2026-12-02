/**
 * 测试台浮标的拖动计算
 *
 * 职责：把指针位移换成视口内的坐标，并在松手时吸附到最近一侧。
 * 边界：纯函数；事件绑定与状态在浮窗组件。
 */
import type { DockPoint } from '../../../utils/evalStorage';

/** 浮标边长：钳制与吸附都按它算 */
export const DOCK_SIZE = 44;
/** 边缘留白 */
export const DOCK_MARGIN = 16;
/** 面板宽度 */
export const PANEL_WIDTH = 360;
/** 浮标与面板的间距 */
export const PANEL_GAP = 12;
/** 判为拖动而非点击的位移阈值 */
export const DRAG_THRESHOLD = 4;

/** 视口尺寸 */
export interface ViewSize {
  /** 视口宽度 */
  width: number;
  /** 视口高度 */
  height: number;
}

/** 取当前视口尺寸；只在事件里调用，不在模块加载时读 */
export function viewSize(): ViewSize {
  return { width: window.innerWidth, height: window.innerHeight };
}

/** 把坐标钳在视口内 */
export function clampDock(point: DockPoint, view: ViewSize): DockPoint {
  const maxX = Math.max(DOCK_MARGIN, view.width - DOCK_SIZE - DOCK_MARGIN);
  const maxY = Math.max(DOCK_MARGIN, view.height - DOCK_SIZE - DOCK_MARGIN);
  return {
    x: Math.min(Math.max(DOCK_MARGIN, point.x), maxX),
    y: Math.min(Math.max(DOCK_MARGIN, point.y), maxY),
  };
}

/** 松手时吸附到最近一侧：浮标中心在右半屏贴右，否则贴左 */
export function snapDock(point: DockPoint, view: ViewSize): DockPoint {
  const center = point.x + DOCK_SIZE / 2;
  const x = center > view.width / 2 ? view.width - DOCK_SIZE - DOCK_MARGIN : DOCK_MARGIN;
  return clampDock({ x, y: point.y }, view);
}

/** 默认位置：右下角，避开输入区与提示条 */
export function defaultDock(view: ViewSize): DockPoint {
  return clampDock({ x: view.width - DOCK_SIZE - DOCK_MARGIN, y: view.height - 160 }, view);
}

/** 面板坐标：浮标在哪半屏，面板就摆在它的另一侧 */
export function panelPoint(point: DockPoint, view: ViewSize, panelHeight: number): DockPoint {
  const onRight = point.x + DOCK_SIZE / 2 > view.width / 2;
  const x = onRight ? point.x - PANEL_WIDTH - PANEL_GAP : point.x + DOCK_SIZE + PANEL_GAP;
  const top = point.y + DOCK_SIZE - panelHeight;
  const maxTop = Math.max(DOCK_MARGIN, view.height - panelHeight - DOCK_MARGIN);
  return {
    x: Math.max(DOCK_MARGIN, Math.min(x, view.width - PANEL_WIDTH - DOCK_MARGIN)),
    y: Math.min(Math.max(DOCK_MARGIN, top), maxTop),
  };
}

/** 三段占比：总时长为 0 时全部给 0，避免 NaN 宽度 */
export function sharesOf(thinking: number, tool: number, model: number): { thinking: number; tool: number; model: number } {
  const total = thinking + tool + model;
  if (!(total > 0)) return { thinking: 0, tool: 0, model: 0 };
  return { thinking: thinking / total, tool: tool / total, model: model / total };
}
