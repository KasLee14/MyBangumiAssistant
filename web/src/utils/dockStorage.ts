/**
 * 浮标位置存储
 *
 * 职责：按存储键读写浮标坐标。
 * 边界：只碰 localStorage；坐标计算在 geometry，面板开合不落盘。
 */

/** 浮标位置：视口坐标，左上角为原点 */
export interface DockPoint {
  /** 横坐标 */
  x: number;
  /** 纵坐标 */
  y: number;
}

/** 读位置；不可用或损坏时返回 null，由调用方回落到默认位置 */
export function readDockPoint(key: string): DockPoint | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as Partial<DockPoint>;
    if (typeof parsed.x !== 'number' || typeof parsed.y !== 'number') return null;
    if (!Number.isFinite(parsed.x) || !Number.isFinite(parsed.y)) return null;
    return { x: parsed.x, y: parsed.y };
  } catch {
    return null;
  }
}

/** 写位置；隐私模式下写入会抛，按「这次不记住」处理 */
export function writeDockPoint(key: string, position: DockPoint): void {
  try {
    localStorage.setItem(key, JSON.stringify(position));
  } catch {
    /* 隐私模式。 */
  }
}
