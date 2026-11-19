import { deltaReceived, frameReceived, sessionsUpdated, streamFatal } from './actions';
import type { AppAction } from './actions';
import type { ServerEvent } from '../types/protocol';

/**
 * 一帧 SSE 事件 → 要派发的 action 列表。
 *
 * **为什么单独成一个纯函数**：这段分派原来写在 `store/stream.ts` 的 `useStreamSubscription`
 * 里（一个 hook，测试碰不到），于是宿主集成测试只能在测试里手写一份同样的分支——两份实现，
 * 改坏真的那份测试照样绿（`web/docs/testing.md` 的「影子型」）。
 *
 * 现在分派只有这一份：Hook 调它、宿主集成测试也调它。
 *
 * 只有会话流帧会带回「当前查看的会话 ID」（`rememberSession` 的输入），所以返回值里只放 action，
 * 需要记会话的地方各自读 `stream.sessionId`。
 */
export function frameActions(frame: ServerEvent): AppAction[] {
  switch (frame.type) {
    case 'fatal':
      return [streamFatal(frame.message)];
    case 'sessions':
      return [sessionsUpdated(frame.sessions)];
    case 'stream':
      return [deltaReceived(frame)];
    case 'state':
      return [frameReceived(frame)];
  }
}
