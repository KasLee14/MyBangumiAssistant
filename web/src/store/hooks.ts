/**
 * store hooks
 *
 * 职责：提供类型化的 dispatch、选择器与快捷键。
 * 边界：不持有状态，状态都在 store。
 */
import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';

import { collapsedSet } from './actions';
import type { AppAction } from './actions';
import type { AppDispatch } from './create';
import { createActions, type Actions } from './operations';
import type { RootState } from './reducers';

/** 类型化的 dispatch */
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
/** 类型化的 selector */
export const useAppSelector = useSelector.withTypes<RootState>();

/** 绑定当前 store 的动作集合 */
export function useActions(): Actions {
  const store = useStore<RootState, AppAction>();
  return useMemo(() => createActions(store), [store]);
}

/** 目录补拉延迟：等 SSE 的会话帧先到 */
const CATALOG_SYNC_DELAY = 800;

/** 当前会话没有出现在目录里时重取会话与命令 */
export function useCatalogSync(): void {
  const actions = useActions();
  const sessionId = useAppSelector(state => state.stream.sessionId);
  const known = useAppSelector(state =>
    state.catalog.sessions.some(session => session.id === state.stream.sessionId)
  );
  useEffect(() => {
    if (sessionId !== '' && known) return;
    const refresh = (): void => {
      void Promise.all([actions.loadSessions(), actions.loadCommands()]).catch(() => {
        /* 打开弹窗时会再取一次 */
      });
    };
    if (sessionId === '') {
      refresh();
      return;
    }
    const timer = setTimeout(refresh, CATALOG_SYNC_DELAY);
    return () => {
      clearTimeout(timer);
    };
  }, [actions, known, sessionId]);
  /* 命令候选随会话变化，切换后重取。 */
  useEffect(() => {
    if (sessionId === '') return;
    void actions.loadCommands().catch(() => {
      /* 命令候选缺失不阻塞输入 */
    });
  }, [actions, sessionId]);
}

/** 按窗口宽度收放侧栏 */
export function useResponsiveCollapse(): void {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const onResize = (): void => {
      dispatch(collapsedSet(window.innerWidth <= 1024));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [dispatch]);
}
