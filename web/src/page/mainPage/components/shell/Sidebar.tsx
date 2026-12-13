/**
 * 侧栏
 *
 * 职责：渲染品牌、新会话、分组列表、归档与底部入口行。
 * 边界：不做分档判定，分档在 relativeTime。
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { PanelIcon } from '../../../../components/icons/PanelIcon';
import { PATH } from '../../../../constants/paths';
import { useActions, useAppSelector } from '../../../../store';
import type { SessionOptionView } from '../../../../types/protocol';
import { SESSION_GROUP_ORDER } from '../../constants/sessionGroups';
import { orderSessions } from '../../utils/orderSessions';
import { relativeTimeLabel, sessionDayGroup } from '../../utils/relativeTime';
import { BrandIcon, BrandName } from './Brand';
import { ArchiveIcon, EditIcon, GearIcon, MeIcon, WrenchIcon } from './icons';
import { SessionMenu } from './SessionMenu';
import { SessionRow } from './SessionRow';
import { useSelectionFlight, useSortFlip, type SelectionOrigin } from './useSidebarMotion';

/** 更多菜单的开合目标 */
type OpenMenu = { session: SessionOptionView; anchor: HTMLElement } | null;

/** 事件流连接状态文案 */
const CONNECTION_LABEL = {
  connecting: '正在连接',
  online: '已连接',
  retrying: '正在重连',
  offline: '连接中断'
};

/** 菜单退场时长 */
const MENU_EXIT_MS = 130;
/** 排序高亮保留时长 */
const MOVING_MS = 480;

/** 侧栏 */
export function Sidebar(): ReactNode {
  const actions = useActions();
  const navigate = useNavigate();
  const sessions = useAppSelector(state => state.catalog.sessions);
  const sessionId = useAppSelector(state => state.stream.sessionId);
  const connection = useAppSelector(state => state.stream.connection);
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const pendingSessionId = useAppSelector(state => state.ui.pendingSessionId);
  const pinned = useAppSelector(state => state.ui.pinned);
  const archived = useAppSelector(state => state.ui.archived);
  const meOpen = useAppSelector(state => state.me.open);

  const currentId = meOpen ? null : (pendingSessionId ?? sessionId);

  const [open, setOpen] = useState<OpenMenu>(null);
  const [menuClosing, setMenuClosing] = useState(false);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const sidebar = useRef<HTMLElement>(null);
  const origin = useRef<SelectionOrigin | null>(null);
  const exitTimer = useRef(0);
  const moveTimer = useRef(0);
  const now = Date.now();

  const closeMenu = useCallback((): void => {
    setMenuClosing(true);
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
    exitTimer.current = window.setTimeout(() => {
      setOpen(null);
      setMenuClosing(false);
    }, MENU_EXIT_MS);
  }, []);

  /** 打开菜单：取消上一段退场，避免旧计时器关掉新菜单 */
  const showMenu = (session: SessionOptionView, anchor: HTMLElement): void => {
    if (open?.anchor === anchor && !menuClosing) {
      closeMenu();
      return;
    }
    if (exitTimer.current) {
      window.clearTimeout(exitTimer.current);
      exitTimer.current = 0;
    }
    setMenuClosing(false);
    setOpen({ session, anchor });
  };

  useEffect(() => {
    if (open === null || menuClosing) return;
    const list = open.anchor.closest('.appSidebarScroll, .archiveList');
    const onScroll = (): void => {
      if (list === null) return;
      const area = list.getBoundingClientRect();
      const rect = open.anchor.getBoundingClientRect();
      if (!open.anchor.isConnected || rect.bottom <= area.top || rect.top >= area.bottom)
        setOpen(null);
    };
    list?.addEventListener('scroll', onScroll);
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('[data-menu-surface], [data-menu-trigger]') !== null
      )
        return;
      closeMenu();
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      open.anchor.focus();
      closeMenu();
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      list?.removeEventListener('scroll', onScroll);
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, menuClosing, closeMenu]);

  useEffect(() => {
    if (collapsed) {
      setOpen(null);
      setMenuClosing(false);
    }
  }, [collapsed]);

  useEffect(
    () => () => {
      if (exitTimer.current) window.clearTimeout(exitTimer.current);
      if (moveTimer.current) window.clearTimeout(moveTimer.current);
    },
    []
  );

  useSelectionFlight({ container: sidebar, currentId, origin });

  const ordered = useMemo(() => orderSessions(sessions), [sessions]);

  const draft = useMemo(
    () =>
      ordered.find(
        session => session.id === (pendingSessionId ?? sessionId) && session.blank === true
      ),
    [ordered, pendingSessionId, sessionId]
  );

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

  const version = `${pinned.join(',')}|${archived.join(',')}|${ordered
    .map(session => session.id)
    .join(',')}|${archivedRows.length}`;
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

  return (
    <aside className="appSidebar" inert={collapsed} ref={sidebar}>
      <div className="appSidebarTop">
        <button
          type="button"
          className="appBrandAction appSidebarBrand"
          title="双击进入测试页"
          onDoubleClick={() => {
            void navigate(PATH.test);
          }}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') void navigate(PATH.test);
          }}
        >
          <BrandIcon />
          <span className="appSidebarIdentity">
            <BrandName />
            <span className="appSidebarStatus" data-state={connection} role="status">
              {CONNECTION_LABEL[connection]}
            </span>
          </span>
        </button>
        <button
          type="button"
          className="appIconButton"
          onClick={actions.toggleSidebar}
          title={collapsed ? '展开侧栏' : '收起侧栏'}
          aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
        >
          <PanelIcon variant="sidebar" />
        </button>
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
          data-current={meOpen}
          aria-current={meOpen ? 'page' : undefined}
          onClick={actions.openMe}
        >
          <span className="appSidebarMeIcon">
            <MeIcon />
          </span>
          <span className="appSidebarMeLabel">我的 Bangumi</span>
        </button>
      </nav>

      <div className="appSidebarScroll">
        {draft === undefined ? null : (
          <button
            type="button"
            className="appNavRow"
            data-current={currentId === draft.id}
            title="当前新对话：发送第一条消息后才会进入历史"
            onClick={() => {
              resume(draft);
            }}
          >
            <span className="appNavTitle">新对话</span>
          </button>
        )}
        {groups.length === 0 ? (
          draft === undefined ? (
            <div className="appEmpty">
              <div className="appEmptyTitle">还没有会话</div>
              <div className="appEmptyHint">点上面的「开启新对话」，或者直接在输入框里提问。</div>
            </div>
          ) : null
        ) : (
          groups.map(group => (
            <Fragment key={group.label}>
              <div className="appSidebarGroup" data-group={group.label}>
                {group.label}
              </div>
              {group.items.map(session => (
                <SessionRow
                  key={session.id}
                  session={session}
                  current={session.id === currentId}
                  meta={metaOf(session)}
                  menuOpen={open?.session.id === session.id}
                  onResume={() => {
                    resume(session);
                  }}
                  onMenuOpen={anchor => {
                    showMenu(session, anchor);
                  }}
                />
              ))}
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
              archivedRows.map(session => (
                <SessionRow
                  key={session.id}
                  session={session}
                  current={session.id === currentId}
                  meta={metaOf(session)}
                  menuOpen={open?.session.id === session.id}
                  onResume={() => {
                    resume(session);
                  }}
                  onMenuOpen={anchor => {
                    showMenu(session, anchor);
                  }}
                />
              ))
            )}
          </div>
        </div>
      </div>

      <div className="appSidebarFooter">
        <button
          type="button"
          className="appIconButton"
          data-tip="Agent 配置"
          title="Agent 配置"
          aria-label="Agent 配置"
          onClick={() => {
            void navigate(PATH.agent);
          }}
        >
          <WrenchIcon />
        </button>
        <button
          type="button"
          className="appIconButton"
          data-tip="设置"
          title="设置"
          aria-label="设置"
          onClick={() => {
            void actions.openSettings(null).catch(() => {
              /* 失败已提示 */
            });
          }}
        >
          <GearIcon />
        </button>
      </div>

      {open === null ? null : (
        <SessionMenu
          key={open.session.id}
          anchor={open.anchor}
          pinned={pinned.includes(open.session.id)}
          archived={archived.includes(open.session.id)}
          closing={menuClosing}
          onTogglePinned={() => {
            markMoving(open.session.id);
            setOpen(null);
            actions.togglePinned(open.session.id);
          }}
          onToggleArchived={() => {
            markMoving(open.session.id);
            setOpen(null);
            actions.toggleArchived(open.session.id);
          }}
        />
      )}
    </aside>
  );
}
