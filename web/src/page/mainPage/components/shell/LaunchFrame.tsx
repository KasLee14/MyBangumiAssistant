/**
 * 主界面启动过渡
 *
 * 职责：首次进入时将开屏图标移至侧栏标题。
 * 边界：主界面同步挂载，连接和数据加载独立进行。
 */
import { useEffect, useState, type ReactNode } from 'react';

import { PATH } from '../../../../constants/paths';
import { BrandIcon, BrandName } from './Brand';

/** 仅从首页启动的文档播放一次 */
let pending = typeof window !== 'undefined' && window.location.pathname === PATH.home;

/** 挂载主界面铺底与可跳过的开屏 */
export function LaunchFrame({
  collapsed,
  children
}: {
  collapsed: boolean;
  children: ReactNode;
}): ReactNode {
  const [launching, setLaunching] = useState(
    () => pending && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    pending = false;
    if (!launching) return;
    const finish = (): void => setLaunching(false);
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') finish();
    };
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', finish);
    window.addEventListener('keydown', onKeyDown);
    const timer = window.setTimeout(finish, 2200);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      motion.removeEventListener('change', finish);
    };
  }, [launching]);

  return (
    <>
      {launching && (
        <button
          type="button"
          className="appLaunch"
          aria-label="跳过 Bangumi 助手开屏"
          onClick={() => setLaunching(false)}
        >
          <span className="appLaunchBackdrop">
            <span className="appLaunchWaves" />
            <BrandName />
          </span>
          <span className="appLaunchFlight">
            <span className="appLaunchTile">
              <BrandIcon />
              <svg aria-hidden="true" viewBox="0 0 128 128">
                <path pathLength="1" d="M27 91.2 C43 99 74.6 89.95 100.2 76.4" />
              </svg>
            </span>
          </span>
        </button>
      )}
      <div
        className="appFrame appHomeFrame"
        data-sidebar={collapsed ? 'collapsed' : 'expanded'}
        inert={launching}
      >
        {children}
      </div>
    </>
  );
}
