/**
 * 主界面启动过渡
 *
 * 职责：首次进入时将开屏图标移至侧栏标题。
 * 边界：落点与终态取自侧栏图标的实际几何。
 */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from 'react';

import { PATH } from '../../../../constants/paths';
import { BrandIcon, BrandName } from './Brand';

/** 开屏飞行层的设计边长 */
const LAUNCH_TILE = 128;

/** 开屏落点测量结果 */
interface LaunchDock {
  /** 落点中心横坐标 */
  centerX: number;
  /** 落点中心纵坐标 */
  centerY: number;
  /** 缩放到侧栏图标的比例 */
  scale: number;
  /** 侧栏图标圆角 */
  radius: number;
  /** 侧栏图标阴影 */
  shadow: string;
}

/** 把阴影长度换算到指定缩放尺度 */
function scaleShadow(shadow: string, factor: number): string {
  return shadow.replace(
    /(-?\d*\.?\d+)px/g,
    (_: string, value: string) => `${(Number(value) * factor).toFixed(2)}px`
  );
}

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
  const [dock, setDock] = useState<LaunchDock | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!launching) return;
    const icon = frameRef.current?.querySelector<HTMLElement>('.appSidebarBrand .appBrandIcon');
    if (icon == null) return;
    const rect = icon.getBoundingClientRect();
    if (rect.width <= 0 || rect.left < 0) return;
    const iconStyle = window.getComputedStyle(icon);
    const radius = Number.parseFloat(iconStyle.borderTopLeftRadius);
    setDock({
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + rect.height / 2,
      scale: rect.width / LAUNCH_TILE,
      radius: Number.isFinite(radius) ? radius : 0,
      shadow: iconStyle.boxShadow
    });
  }, [launching]);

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

  const dockStyle =
    dock === null
      ? undefined
      : ({
          '--launch-x': `${dock.centerX}px`,
          '--launch-y': `${dock.centerY}px`,
          '--launch-scale': dock.scale,
          '--launch-radius': `${(dock.radius / dock.scale).toFixed(2)}px`,
          '--launch-shadow': scaleShadow(dock.shadow, 1 / dock.scale)
        } as CSSProperties);

  return (
    <>
      {launching && (
        <button
          type="button"
          className="appLaunch"
          style={dockStyle}
          data-docked={dock === null ? undefined : ''}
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
        ref={frameRef}
      >
        {children}
      </div>
    </>
  );
}
