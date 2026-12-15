/**
 * 按需组件
 *
 * 职责：首次挂载或预取时加载组件，资源就绪即显示。
 * 边界：只缓存组件模块，不缓存实例和业务状态。
 */
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';

/** 合并并发加载，失败后允许重试 */
export function onDemand<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
  fallback: ReactNode = null
) {
  let resolved: ComponentType<Props> | undefined;
  let pending: Promise<ComponentType<Props>> | undefined;
  const preload = (): Promise<ComponentType<Props>> => {
    pending ??= load().then(
      component => {
        resolved = component;
        return component;
      },
      (error: unknown) => {
        pending = undefined;
        throw error;
      }
    );
    return pending;
  };

  function useView(enabled: boolean) {
    const [View, setView] = useState(() => resolved);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      if (!enabled || View || failed) return;
      let active = true;
      void preload().then(
        component => {
          if (active) setView(() => component);
        },
        () => {
          if (active) setFailed(true);
        }
      );
      return () => {
        active = false;
      };
    }, [enabled, View, failed]);
    const error = failed ? (
      <button type="button" onClick={() => setFailed(false)}>
        加载失败，重试
      </button>
    ) : null;
    return { View, error };
  }

  function Deferred(props: Props): ReactNode {
    const { View, error } = useView(true);
    return View ? <View {...props} /> : (error ?? fallback);
  }
  return Object.assign(Deferred, { preload, useView });
}
