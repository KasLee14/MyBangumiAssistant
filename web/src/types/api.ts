/**
 * 事件流回调契约
 *
 * 职责：定义会话状态事件流的两个回调。
 * 边界：不含连接与重连，由 api 模块负责。
 */
import type { ServerEvent } from './protocol';

/** 会话状态事件流回调 */
export interface StreamHandlers {
  /** 收到一帧事件 */
  onFrame(frame: ServerEvent): void;
  /** 连接开合状态变化 */
  onStatus(connected: boolean): void;
}
