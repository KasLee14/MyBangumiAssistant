/**
 * 会话菜单浮窗
 *
 * 职责：按锚点定位并渲染会话行的置顶与归档菜单。
 * 边界：不读 store，开合与回调由侧栏给。
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from 'react';
import { createPortal } from 'react-dom';

import { ArchiveIcon, PinIcon } from './icons';

/** 浮窗与锚点的间距 */
const MENU_GAP = 6;
/** 浮窗距视口的最小留白 */
const MENU_MARGIN = 12;

/** 浮窗入参 */
export interface SessionMenuProps {
  /** 锚点元素 */
  anchor: HTMLElement;
  /** 该会话是否已置顶 */
  pinned: boolean;
  /** 该会话是否已归档 */
  archived: boolean;
  /** 是否正在退场 */
  closing?: boolean;
  /** 切换置顶 */
  onTogglePinned(): void;
  /** 切换归档 */
  onToggleArchived(): void;
}

/** 限制到给定区间 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/** 在锚点旁算出浮窗坐标 */
function placeMenu(anchor: HTMLElement, node: HTMLDivElement): CSSProperties {
  const rect = anchor.getBoundingClientRect();
  const width = node.offsetWidth;
  const height = node.offsetHeight;
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = document.documentElement.clientHeight;
  const right = rect.right + MENU_GAP;
  const left =
    right + width <= viewportWidth - MENU_MARGIN
      ? right
      : rect.left - MENU_GAP - width >= MENU_MARGIN
        ? rect.left - MENU_GAP - width
        : viewportWidth - width - MENU_MARGIN;
  const down = rect.bottom + MENU_GAP;
  const top =
    down + height <= viewportHeight - MENU_MARGIN
      ? down
      : rect.top - MENU_GAP - height >= MENU_MARGIN
        ? rect.top - MENU_GAP - height
        : MENU_MARGIN;
  return {
    left: clamp(left, MENU_MARGIN, viewportWidth - width - MENU_MARGIN),
    top: clamp(top, MENU_MARGIN, viewportHeight - height - MENU_MARGIN)
  };
}

/** 会话菜单浮窗 */
export function SessionMenu({
  anchor,
  pinned,
  archived,
  closing = false,
  onTogglePinned,
  onToggleArchived
}: SessionMenuProps): ReactNode {
  const menu = useRef<HTMLDivElement>(null);
  const focused = useRef(false);
  const [position, setPosition] = useState<CSSProperties | null>(null);

  const place = useCallback((): void => {
    if (menu.current === null) return;
    setPosition(placeMenu(anchor, menu.current));
  }, [anchor]);

  useLayoutEffect(() => {
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [place]);

  useEffect(() => {
    if (position === null || focused.current) return;
    focused.current = true;
    menu.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [position]);

  return createPortal(
    <div
      ref={menu}
      className="appSessionMenu"
      data-menu-surface="true"
      data-leaving={closing ? 'true' : 'false'}
      role="menu"
      aria-label="会话操作"
      style={position ?? { left: 0, top: 0, visibility: 'hidden' }}
    >
      <button type="button" role="menuitem" className="appMenuRow" onClick={onTogglePinned}>
        <span className="appMenuIcon">
          <PinIcon />
        </span>
        {pinned ? '取消置顶' : '置顶会话'}
      </button>
      <span className="appSessionMenuSep" aria-hidden="true" />
      <button type="button" role="menuitem" className="appMenuRow" onClick={onToggleArchived}>
        <span className="appMenuIcon">
          <ArchiveIcon />
        </span>
        {archived ? '取消归档' : '归档对话'}
      </button>
    </div>,
    document.body
  );
}
