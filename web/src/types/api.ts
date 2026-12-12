/**
 * 事件流回调契约
 *
 * 职责：定义会话状态事件流的两个回调。
 * 边界：不含连接与重连，由 api 模块负责。
 */
import type { ServerEvent } from './protocol';

/** 事件流连接阶段 */
export type ConnectionState = 'connecting' | 'online' | 'retrying' | 'offline';

/** 会话状态事件流回调 */
export interface StreamHandlers {
  /** 收到一帧事件 */
  onFrame(frame: ServerEvent): void;
  /** 连接开合状态变化 */
  onStatus(connection: ConnectionState): void;
}

/** 视觉回归的执行请求 */
export interface VisualRunPayload {
  /** 要跑的用例；省略表示全部 */
  caseIds?: string[];
  /** 被测页面地址 */
  origin: string;
  /** 是否清空上一批结果 */
  reset: boolean;
}
