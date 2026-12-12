/**
 * 侧栏
 *
 * 职责：渲染品牌、新会话、分组列表与底部入口行。
 * 边界：不做分档判定，分档在 relativeTime。
 */
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { HoverCard, useHoverCard } from '../../../../components/hoverCard';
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

/** 更多菜单的开合目标 */
type OpenMenu = { session: SessionOptionView; anchor: HTMLElement } | null;

/** 事件流连接状态文案 */
const CONNECTION_LABEL = {
  connecting: '正在连接',
  online: '已连接',
  retrying: '正在重连',
  offline: '连接中断'
};

/** 侧栏 */
export function Sidebar(): ReactNode {
  const actions = useActions();
  const navigate = useNavigate();
  const sessions = useAppSelector(state => state.catalog.sessions);
  const sessionId = useAppSelector(state => state.stream.sessionId);
  const connection = useAppSelector(state => state.stream.connection);
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const switching = useAppSelector(state => state.ui.switching);
  const pendingSessionId = useAppSelector(state => state.ui.pendingSessionId);
  const pinned = useAppSelector(state => state.ui.pinned);
  const archived = useAppSelector(state => state.ui.archived);
  const meOpen = useAppSelector(state => state.me.open);

  const currentId = pendingSessionId ?? (switching ? null : sessionId);

  const [open, setOpen] = useState<OpenMenu>(null);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const hint = useHoverCard<SessionOptionView>();
  const now = Date.now();

  useEffect(() => {
    if (open === null) return;
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('[data-menu-surface], [data-menu-trigger]') !== null
      )
        return;
      setOpen(null);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      open.anchor.focus();
      setOpen(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (collapsed) setOpen(null);
  }, [collapsed]);

  const ordered = useMemo(() => orderSessions(sessions), [sessions]);

  const draft = useMemo(
    () =>
      currentId === null
        ? undefined
        : ordered.find(session => session.id === currentId && session.blank === true),
    [ordered, currentId]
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

  const metaOf = (session: SessionOptionView): string => {
    if (session.busy) return '运行中';
    if (session.id === currentId) return '当前';
    return relativeTimeLabel(session.modified, now);
  };

  const resume = (session: SessionOptionView): void => {
    actions.closeMe();
    void actions.resumeSession(session).catch(() => {
      /* 失败已提示 */
    });
  };

  const hintTime = hint.payload === null ? '' : relativeTimeLabel(hint.payload.modified, now);

  return (
    <aside className="appSidebar" inert={collapsed}>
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
            data-current="true"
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
              <div className="appSidebarGroup">{group.label}</div>
              {group.items.map((session, position) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  current={session.id === currentId}
                  meta={group.label === '置顶' ? null : metaOf(session)}
                  menuOpen={open?.session.id === session.id}
                  hint={hint.bind(session)}
                  order={position}
                  onResume={() => {
                    resume(session);
                  }}
                  onMenuOpen={anchor => {
                    setOpen({ session, anchor });
                  }}
                />
              ))}
            </Fragment>
          ))
        )}
        {archivedRows.length === 0 ? null : (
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
              <span className="appSidebarArchivedCount">{archivedRows.length}</span>
              <span className="appSidebarArchivedArrow" aria-hidden="true" />
            </button>
            {archivedOpen
              ? archivedRows.map(session => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    current={session.id === currentId}
                    meta={relativeTimeLabel(session.modified, now)}
                    menuOpen={open?.session.id === session.id}
                    hint={hint.bind(session)}
                    order={null}
                    onResume={() => {
                      resume(session);
                    }}
                    onMenuOpen={anchor => {
                      setOpen({ session, anchor });
                    }}
                  />
                ))
              : null}
          </div>
        )}
      </div>

      <div className="appSidebarFooter">
        <button
          type="button"
          className="appIconButton"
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
          anchor={open.anchor}
          pinned={pinned.includes(open.session.id)}
          archived={archived.includes(open.session.id)}
          onTogglePinned={() => {
            actions.togglePinned(open.session.id);
            setOpen(null);
          }}
          onToggleArchived={() => {
            actions.toggleArchived(open.session.id);
            setOpen(null);
          }}
        />
      )}

      <HoverCard
        anchor={hint.anchor}
        open={hint.payload !== null}
        placement="right"
        label="会话信息"
      >
        {hint.payload === null ? null : (
          <>
            <div className="appHoverCardTitle">{hint.payload.name || '新会话'}</div>
            {hintTime === '' ? null : <div className="appHoverCardMeta">{hintTime}</div>}
          </>
        )}
      </HoverCard>
    </aside>
  );
}
