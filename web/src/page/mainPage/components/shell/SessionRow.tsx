/**
 * 会话行
 *
 * 职责：渲染会话行容器、标题、时间与更多按钮。
 * 边界：不读 store，切换与开合由侧栏给。
 */
import { motion } from 'motion/react';
import type { ReactNode } from 'react';

import type { HoverCardEvents } from '../../../../components/hoverCard';
import { DURATION, EASE_SPRING, SHIFT, STAGGER } from '../../../../constants/motion';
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
  /** 悬停卡事件 */
  hint: HoverCardEvents;
  /** 入场位置；null 表示跳过动效 */
  order: number | null;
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
  order,
  onResume,
  onMenuOpen
}: SessionRowProps): ReactNode {
  const content = (
    <>
      <button
        type="button"
        className="appNavRow"
        data-current={current}
        {...hint}
        onClick={onResume}
      >
        <span className="appNavTitle">{session.name || '新会话'}</span>
        {meta === null ? null : <span className="appNavMeta">{meta}</span>}
      </button>
      <button
        type="button"
        className="appNavAction"
        data-menu-trigger="true"
        title="更多"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={event => {
          onMenuOpen(event.currentTarget);
        }}
      >
        <EllipsisIcon />
      </button>
    </>
  );

  if (order === null) {
    return (
      <div className="appNavItem" data-menu-open={menuOpen}>
        {content}
      </div>
    );
  }

  return (
    <motion.div
      className="appNavItem"
      data-menu-open={menuOpen}
      initial={{ opacity: 0, y: SHIFT.row, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: DURATION.slow,
        ease: EASE_SPRING,
        delay: Math.min(order, 8) * STAGGER
      }}
    >
      {content}
    </motion.div>
  );
}
