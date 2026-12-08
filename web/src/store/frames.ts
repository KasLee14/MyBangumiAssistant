/**
 * 帧分派
 *
 * 职责：把一帧宿主事件翻译成要派发的动作列表。
 * 边界：不做状态变更，变更由 reducer 负责。
 */
import type { ServerEvent } from '../types/protocol';
import {
  deltaReceived,
  frameReceived,
  meSubscriptionsLoaded,
  sessionsUpdated,
  streamFatal
} from './actions';
import type { AppAction } from './actions';

/** 分派一帧事件 */
export function frameActions(frame: ServerEvent): AppAction[] {
  switch (frame.type) {
    case 'fatal':
      return [streamFatal(frame.message)];
    case 'sessions':
      return [sessionsUpdated(frame.sessions)];
    case 'subscriptions':
      return [meSubscriptionsLoaded(frame.items)];
    case 'stream':
      return [deltaReceived(frame)];
    case 'state':
      return [frameReceived(frame)];
  }
}
