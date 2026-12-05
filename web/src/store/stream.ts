/**
 * 事件流订阅
 *
 * 职责：建立宿主事件流连接并转发动作。
 * 边界：不解析帧内容，分派在 frames 里。
 */
import { useEffect } from 'react';
import { openStream, rememberSession } from '../utils/api';
import { connectionChanged } from './actions';
import { frameActions } from './frames';
import { useStore } from 'react-redux';
import type { RootState, AppStore } from './create';
import type { AppAction } from './actions';
import { useAppDispatch } from './hooks';

/** 订阅事件流，卸载即关闭 */
export function useStreamSubscription(): void {
  const dispatch = useAppDispatch();
  const store = useStore<RootState, AppAction>() as AppStore;
  useEffect(() => openStream({
    onFrame: frame => {
      for (const action of frameActions(frame)) dispatch(action);
      if (frame.type === 'state' || frame.type === 'stream') rememberSession(store.getState().stream.sessionId);
    },
    onStatus: connected => { dispatch(connectionChanged(connected)); },
  }), [dispatch, store]);
}
