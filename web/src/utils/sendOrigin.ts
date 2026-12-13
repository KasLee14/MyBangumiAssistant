/**
 * 发送起点
 *
 * 职责：暂存一次发送的屏幕起点，供回显气泡做位移动画。
 * 边界：只记一次，取出即清，不参与渲染。
 */

/** 一次发送的起点 */
export interface SendOrigin {
  /** 发出的会话 id */
  sessionId: string;
  /** 发出的正文 */
  text: string;
  /** 起点横坐标 */
  x: number;
  /** 起点纵坐标 */
  y: number;
  /** 是否从追问胶囊发出 */
  clicked: boolean;
}

/** 当前待用起点 */
let pending: SendOrigin | null = null;

/** 记下一次发送起点 */
export function rememberSendOrigin(origin: SendOrigin): void {
  pending = origin;
}

/** 取出与正文匹配的起点；不匹配则保留 */
export function takeSendOrigin(text: string, sessionId: string): SendOrigin | null {
  if (pending === null) return null;
  if (pending.text !== text || pending.sessionId !== sessionId) return null;
  const hit = pending;
  pending = null;
  return hit;
}

/** 丢弃待用起点 */
export function dropSendOrigin(): void {
  pending = null;
}
