import { useEffect } from 'react';
import { openStream, rememberSession } from '../utils/api';
import { connectionChanged } from './actions';
import { frameActions } from './frames';
import { useStore } from 'react-redux';
import type { RootState, AppStore } from './index';
import type { AppAction } from './actions';
import { useAppDispatch } from './hooks';

/**
 * 订阅宿主事件流。
 *
 * 订阅的处理逻辑只有转发：「这一帧变成哪些 action」的判断在 `store/frames.ts` 的纯函数里
 * （谁都能直接调它，于是不会出现第二份分派），标量覆盖与条目合并的语义在 `reducers/stream.ts` 里。
 * 事件源只在主界面挂载期间建立，卸载即关闭。
 */
export function useStreamSubscription(): void {
  const dispatch = useAppDispatch();
  const store = useStore<RootState, AppAction>() as AppStore;
  useEffect(() => openStream({
    onFrame: frame => {
      for (const action of frameActions(frame)) dispatch(action);
      // 会话流的两类帧会带最新的会话 ID：记住它，刷新页面时才能回到同一个会话。
      if (frame.type === 'state' || frame.type === 'stream') rememberSession(store.getState().stream.sessionId);
    },
    onStatus: connected => { dispatch(connectionChanged(connected)); },
  }), [dispatch, store]);
}
