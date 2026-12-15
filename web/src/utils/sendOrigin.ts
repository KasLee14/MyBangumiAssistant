/**
 * 发送起点
 *
 * 职责：暂存一次发送的屏幕起点，供回显气泡做位移动画。
 * 边界：只记一次，取出即清，不参与渲染。
 */

/** 起点有效期，超过就不再认作本次发送 */
const TTL_MS = 3000;

/** 一次发送的起点 */
export interface SendOrigin {
  /** 本次发送的唯一序号 */
  id: number;
  /** 发出的会话 id */
  sessionId: string;
  /** 发出的正文 */
  text: string;
  /** 起点横坐标 */
  x: number;
  /** 起点纵坐标 */
  y: number;
  /** 是否从追问胶囊或示例发出 */
  clicked: boolean;
  /** 记录时刻，用于丢弃过期起点 */
  at: number;
}

/** 当前待用起点 */
let pending: SendOrigin | null = null;

/** 发送序号 */
let sequence = 0;

/** 记下一次发送起点，返回本次序号 */
export function rememberSendOrigin(origin: Omit<SendOrigin, 'id' | 'at'>): number {
  sequence += 1;
  pending = { ...origin, id: sequence, at: performance.now() };
  return sequence;
}

/** 按会话与正文找本次待用起点 */
export function peekSendOrigin(sessionId: string, text: string): SendOrigin | null {
  if (pending === null) return null;
  if (pending.sessionId !== sessionId || pending.text !== text) return null;
  if (performance.now() - pending.at > TTL_MS) {
    pending = null;
    return null;
  }
  return pending;
}

/** 取出指定序号的起点；取出即清 */
export function takeSendOrigin(id: number): SendOrigin | null {
  if (pending?.id !== id) return null;
  const hit = pending;
  pending = null;
  return hit;
}

/** 丢弃待用起点；给定序号时只丢那一次 */
export function dropSendOrigin(id?: number): void {
  if (id === undefined || pending?.id === id) pending = null;
}
