/**
 * 侧栏
 *
 * 职责：渲染品牌、新会话、分组列表、归档与底部入口行。
 * 边界：不做分档判定，分档在 relativeTime。
 */
import { IconButton, Sidebar as NoirSidebar } from '@noir/ui';
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { HoverCard, useHoverCard } from '../../../../components/hoverCard';
import { PanelIcon } from '../../../../components/icons/PanelIcon';
import { useActions, useAppDispatch, useAppSelector } from '../../../../store';
import type { SessionOptionView } from '../../../../types/protocol';
import { relativeTimeLabel, sessionDayGroup } from '../../../../utils/relativeTime';
import { SESSION_GROUP_ORDER } from '../../constants/sessionGroups';
import { orderSessions } from '../../utils/orderSessions';
import { BrandIcon, BrandName } from './Brand';
import { ArchiveIcon, EditIcon, GearIcon, MeIcon } from './icons';
import { SessionRow } from './SessionRow';
import { useSelectionFlight, useSortFlip, type SelectionOrigin } from './useSidebarMotion';

/** 事件流连接状态文案 */
const CONNECTION_LABEL = {
  connecting: '正在连接',
  online: '已连接',
  retrying: '正在重连',
  offline: '连接中断'
};

/** 排序高亮保留时长 */
const MOVING_MS = 480;

/** 侧栏 */
export function Sidebar(): ReactNode {
  const actions = useActions();
  const sessions = useAppSelector(state => state.catalog.sessions);
  const sessionId = useAppSelector(state => state.stream.sessionId);
  const connection = useAppSelector(state => state.stream.connection);
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const pendingSessionId = useAppSelector(state => state.ui.pendingSessionId);
  const pinned = useAppSelector(state => state.ui.pinned);
  const archived = useAppSelector(state => state.ui.archived);
  const meOpen = useAppSelector(state => state.me.open);
  const toolOpen = useAppSelector(state => state.me.tools);
  const dispatch = useAppDispatch();

  const currentId = meOpen ? null : (pendingSessionId ?? sessionId);

  const hint = useHoverCard<SessionOptionView>();
  const [open, setOpen] = useState<string | null>(null);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const sidebar = useRef<HTMLElement>(null);
  const origin = useRef<SelectionOrigin | null>(null);
  const moveTimer = useRef(0);
  const now = Date.now();

  useEffect(() => {
    if (collapsed) {
      setOpen(null);
    }
  }, [collapsed]);

  useEffect(() => {
    if (open === null) return;
    const trigger = sidebar.current?.querySelector(
      '.appNavItem[data-menu-open="true"] .appNavAction'
    );
    if (!trigger) {
      setOpen(null);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => !entry.isIntersecting)) setOpen(null);
    });
    observer.observe(trigger);
    return () => observer.disconnect();
  }, [open, sessions]);

  useEffect(
    () => () => {
      if (moveTimer.current) window.clearTimeout(moveTimer.current);
    },
    []
  );

  useSelectionFlight({ container: sidebar, currentId, origin });

  const ordered = useMemo(() => orderSessions(sessions), [sessions]);

  const groups = useMemo(() => {
    const buckets = new Map<string, SessionOptionView[]>(
      SESSION_GROUP_ORDER.map(label => [label, []])
    );
    const pinnedSet = new Set(pinned);
    const archivedSet = new Set(archived);
    const pinnedRows: SessionOptionView[] = [];
    for (const id of pinned) {
      const session = ordered.find(candidate => candidate.id === id);
      if (session !== undefined && session.blank !== true && !archivedSet.has(session.id))
        pinnedRows.push(session);
    }
    if (pinnedRows.length > 0) buckets.set('置顶', pinnedRows);
    for (const session of ordered) {
      if (session.blank === true || pinnedSet.has(session.id) || archivedSet.has(session.id))
        continue;
      buckets.get(sessionDayGroup(session.modified, now))?.push(session);
    }
    return SESSION_GROUP_ORDER.map(label => ({ label, items: buckets.get(label) ?? [] })).filter(
      group => group.items.length > 0
    );
  }, [ordered, pinned, archived, now]);

  const archivedRows = useMemo(() => {
    const rows: SessionOptionView[] = [];
    for (const id of archived) {
      const session = ordered.find(candidate => candidate.id === id);
      if (session !== undefined && session.blank !== true) rows.push(session);
    }
    return rows;
  }, [archived, ordered]);

  const version = `${groups
    .map(group => `${group.label}:${group.items.map(session => session.id).join(',')}`)
    .join('|')}|${archivedRows.map(session => session.id).join(',')}`;
  useSortFlip({ container: sidebar, movingId, version });

  const metaOf = (session: SessionOptionView): string => {
    if (session.busy) return '运行中';
    if (session.id === currentId) return '当前';
    return relativeTimeLabel(session.modified, now);
  };

  /** 记下点击前的选中位置，供背景飞行使用 */
  const captureOrigin = (): void => {
    const container = sidebar.current;
    if (container === null || currentId === null) return;
    const row = container.querySelector<HTMLElement>(
      `.appNavItem[data-sid="${CSS.escape(currentId)}"] .appNavRow`
    );
    const panel = row?.closest<HTMLElement>('.appSidebarScroll, .archiveList') ?? null;
    if (row === null || panel === null) return;
    const marker = panel.querySelector('.selectionFlight');
    origin.current = { id: currentId, box: (marker ?? row).getBoundingClientRect(), panel };
  };

  const resume = (session: SessionOptionView): void => {
    actions.closeMe();
    if (session.id !== currentId) captureOrigin();
    void actions.resumeSession(session).catch(() => {
      /* 失败已提示 */
    });
  };

  /** 标记一次排序，供 FLIP 高亮 */
  const markMoving = (id: string): void => {
    setMovingId(id);
    if (moveTimer.current) window.clearTimeout(moveTimer.current);
    moveTimer.current = window.setTimeout(() => {
      setMovingId(null);
    }, MOVING_MS);
  };

  /** 渲染普通与归档会话行 */
  const renderSession = (session: SessionOptionView): ReactNode => (
    <SessionRow
      key={session.id}
      session={session}
      current={session.id === currentId}
      meta={metaOf(session)}
      hint={hint.bind(session)}
      menuOpen={open === session.id}
      onResume={() => {
        resume(session);
      }}
      pinned={pinned.includes(session.id)}
      archived={archived.includes(session.id)}
      onMenuChange={visible => setOpen(visible ? session.id : null)}
      onAction={key => {
        markMoving(session.id);
        if (key === 'pin') actions.togglePinned(session.id);
        else actions.toggleArchived(session.id);
      }}
    />
  );

  return (
    <NoirSidebar label="会话导航" className="appSidebar" collapsed={collapsed} ref={sidebar}>
      <div className="appSidebarTop">
        <div className="appSidebarBrand">
          <BrandIcon />
          <span className="appSidebarIdentity">
            <BrandName />
            <span className="appSidebarStatus" data-state={connection} role="status">
              {CONNECTION_LABEL[connection]}
            </span>
          </span>
        </div>
        <IconButton
          type="button"
          className="appIconButton"
          onClick={actions.toggleSidebar}
          title={collapsed ? '展开侧栏' : '收起侧栏'}
          aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
        >
          <PanelIcon variant="sidebar" />
        </IconButton>
      </div>

      <button
        type="button"
        className="appSidebarNew"
        onClick={() => {
          actions.closeMe();
          void actions.newSession().catch(() => {
            /* 失败已提示 */
          });
        }}
      >
        <EditIcon />
        开启新对话
      </button>

      <nav className="appSidebarNav" aria-label="我的">
        <button
          type="button"
          className="appSidebarMe"
          data-current={meOpen && !toolOpen}
          aria-current={meOpen && !toolOpen ? 'page' : undefined}
          onClick={actions.openMe}
        >
          <span className="appSidebarMeIcon">
            <MeIcon />
          </span>
          <span className="appSidebarMeLabel">我的 Bangumi</span>
        </button>
        <button
          type="button"
          className="appSidebarMe"
          data-current={toolOpen}
          aria-current={toolOpen ? 'page' : undefined}
          onClick={() => dispatch({ type: 'me/tools' })}
        >
          <span className="appSidebarMeIcon">
            <NineIcon />
          </span>
          <span className="appSidebarMeLabel">工具</span>
        </button>
      </nav>

      <div className="appSidebarScroll">
        {groups.length === 0 ? (
          <div className="appEmpty">
            <div className="appEmptyTitle">还没有会话</div>
            <div className="appEmptyHint">点上面的「开启新对话」，或者直接在输入框里提问。</div>
          </div>
        ) : (
          groups.map(group => (
            <Fragment key={group.label}>
              <div className="appSidebarGroup" data-group={group.label}>
                {group.label}
              </div>
              {group.items.map(renderSession)}
            </Fragment>
          ))
        )}
      </div>

      <div className="appSidebarArchived" data-open={archivedOpen}>
        <button
          type="button"
          className="appSidebarArchivedToggle"
          aria-expanded={archivedOpen}
          onClick={() => {
            setArchivedOpen(value => !value);
          }}
        >
          <span className="appSidebarArchivedIcon">
            <ArchiveIcon />
          </span>
          <span className="appSidebarArchivedLabel">已归档</span>
          <span key={archivedRows.length} className="appSidebarArchivedCount">
            {archivedRows.length}
          </span>
          <span className="appSidebarArchivedArrow" aria-hidden="true" />
        </button>
        <div className="archivePanel" inert={!archivedOpen}>
          <div className="archiveList">
            {archivedRows.length === 0 ? (
              <span className="archiveEmpty">还没有归档的会话</span>
            ) : (
              archivedRows.map(renderSession)
            )}
          </div>
        </div>
      </div>

      <div className="appSidebarFooter">
        <IconButton
          type="button"
          className="appIconButton"
          title="设置"
          aria-label="设置"
          onClick={() => {
            void actions.openSettings(null).catch(() => {
              /* 失败已提示 */
            });
          }}
        >
          <GearIcon />
        </IconButton>
      </div>

      <HoverCard
        anchor={hint.anchor}
        open={!collapsed && open === null && movingId === null && hint.payload !== null}
        placement="right"
        label="会话信息"
      >
        {hint.payload === null ? null : (
          <>
            <div className="appHoverCardTitle">{hint.payload.name || '新会话'}</div>
            <div className="appHoverCardMeta">{relativeTimeLabel(hint.payload.modified, now)}</div>
          </>
        )}
      </HoverCard>
    </NoirSidebar>
  );
}

/** 九宫格图标 */
export function NineIcon(): ReactNode {
  return (
    <svg viewBox="0 0 18 18" width="17" height="17" fill="currentColor" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <rect
          key={i}
          x={1 + 6 * (i % 3)}
          y={1 + 6 * Math.floor(i / 3)}
          width="4"
          height="4"
          rx="1"
        />
      ))}
    </svg>
  );
}
