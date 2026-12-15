/**
 * 会话行
 *
 * 职责：渲染会话行容器、标题、时间与更多按钮。
 * 边界：不读 store，切换与开合由侧栏给。
 */
import type { ReactNode } from 'react';

import type { HoverCardEvents } from '../../../../components/hoverCard';
import type { SessionOptionView } from '../../../../types/protocol';
import { EllipsisIcon } from './icons';

/** 会话行入参 */
export interface SessionRowProps {
  /** 会话数据 */
  session: SessionOptionView;
  /** 是否是当前会话 */
  current: boolean;
  /** 行尾相对时间；null 表示不显示 */
  meta: string | null;
  /** 更多菜单是否挂在本行 */
  menuOpen: boolean;
  /** 会话预览事件 */
  hint: HoverCardEvents;
  /** 切到该会话 */
  onResume(): void;
  /** 打开更多菜单 */
  onMenuOpen(anchor: HTMLElement): void;
}

/** 会话行 */
export function SessionRow({
  session,
  current,
  meta,
  menuOpen,
  hint,
  onResume,
  onMenuOpen
}: SessionRowProps): ReactNode {
  return (
    <div className="appNavItem" data-sid={session.id} data-menu-open={menuOpen}>
      <button
        type="button"
        className="appNavRow"
        data-current={current}
        {...hint}
        aria-current={current ? 'true' : undefined}
        onClick={onResume}
      >
        <span className="appNavTitle">{session.name || '新会话'}</span>
        {meta === null ? null : <span className="appNavMeta">{meta}</span>}
      </button>
      <button
        type="button"
        className="appNavAction"
        data-menu-trigger="true"
        data-tip="更多"
        title="更多"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={event => {
          onMenuOpen(event.currentTarget);
        }}
      >
        <EllipsisIcon />
      </button>
    </div>
  );
}
