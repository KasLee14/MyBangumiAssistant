/**
 * 测试台浮标的位置
 *
 * 职责：用固定存储键读写测试台浮标坐标。
 * 边界：只碰 localStorage；坐标计算在共享 geometry，开合不落盘。
 */
import { readDockPoint as read, writeDockPoint as write, type DockPoint } from '../components/dock/storage';

export type { DockPoint } from '../components/dock/storage';

/** 主界面测试台的位置键 */
const POSITION_KEY = 'bgm-assistant.eval-dock';

/** 读位置；不可用或损坏时返回 null，由调用方回落到默认位置 */
export function readDockPoint(): DockPoint | null {
  return read(POSITION_KEY);
}

/** 写位置；隐私模式下写入会抛，按「这次不记住」处理 */
export function writeDockPoint(position: DockPoint): void {
  write(POSITION_KEY, position);
}
