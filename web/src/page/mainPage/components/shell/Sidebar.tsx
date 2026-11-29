/**
 * 侧栏
 *
 * 职责：渲染品牌、新会话、分组列表与用户行。
 * 边界：不做分档判定，分档在 relativeTime。
 */
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { SessionOptionView } from '../../../../types/protocol';
import { Stagger } from './Stagger';
import { PATH } from '../../../../constants/paths';
import { useActions, useAppSelector } from '../../../../store/hooks';
import { SESSION_GROUP_ORDER } from '../../constants/sessionGroups';
import { relativeTimeLabel, sessionDayGroup } from '../../utils/relativeTime';
import { EditIcon, GearIcon, PanelIcon, WrenchIcon } from './icons';

/** 行内菜单的开合目标 */
type OpenMenu = { kind: 'row'; sessionId: string } | null;

/** 侧栏 */
export function Sidebar(): ReactNode {
  const actions = useActions();
  const navigate = useNavigate();
  const sessions = useAppSelector(state => state.catalog.sessions);
  const sessionId = useAppSelector(state => state.stream.sessionId);
  const connected = useAppSelector(state => state.stream.connected);
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const switching = useAppSelector(state => state.ui.switching);
  const pendingSessionId = useAppSelector(state => state.ui.pendingSessionId);
  const pinned = useAppSelector(state => state.ui.pinned);
  const username = useAppSelector(state => state.stream.loginUsername);

  const currentId = pendingSessionId ?? (switching ? null : sessionId);

  const [open, setOpen] = useState<OpenMenu>(null);
  const now = Date.now();

  useEffect(() => {
    if (open === null) return;
    const onPointerDown = (event: MouseEvent): void => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-menu-surface], [data-menu-trigger]') !== null) return;
      setOpen(null);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (collapsed) setOpen(null);
  }, [collapsed]);

  const groups = useMemo(() => {
    const buckets = new Map<string, SessionOptionView[]>(SESSION_GROUP_ORDER.map(label => [label, []]));
    const pinnedRows: SessionOptionView[] = [];
    const pinnedSet = new Set(pinned);
    for (const id of pinned) {
      const session = sessions.find(candidate => candidate.id === id);
      if (session !== undefined) pinnedRows.push(session);
    }
    if (pinnedRows.length > 0) buckets.set('置顶', pinnedRows);
    for (const session of sessions) {
      if (pinnedSet.has(session.id)) continue;
      buckets.get(sessionDayGroup(session.modified, now))?.push(session);
    }
    return SESSION_GROUP_ORDER
      .map(label => ({ label, items: buckets.get(label) ?? [] }))
      .filter(group => group.items.length > 0);
  }, [sessions, pinned, now]);

  const metaOf = (session: SessionOptionView): string => {
    if (session.awaitingConfirmation) return '待确认';
    if (session.awaitingLogin) return '待登录';
    if (session.busy) return '运行中';
    if (session.id === currentId) return '当前';
    return relativeTimeLabel(session.modified, now);
  };

  const resume = (session: SessionOptionView): void => {
    void actions.resumeSession(session).catch(() => { /* 失败已提示 */ });
  };

  return (
    <aside className="appSidebar">
      <div className="appSidebarTop">
        <span
          className="appBrandAction appSidebarBrand"
          data-debug-toggle="true"
          role="button"
          tabIndex={0}
          title="双击进入卡片实验室"
          onDoubleClick={() => { void navigate(PATH.lab); }}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') void navigate(PATH.lab);
          }}
        >
          Bangumi 助手
        </span>
        <span
          className="appSidebarStatus"
          data-state={connected ? 'on' : 'off'}
          title={connected ? '已连接' : '连接中断'}
          aria-label={connected ? '已连接' : '连接中断'}
          role="img"
        />
        <button
          type="button"
          className="appIconButton"
          onClick={actions.toggleSidebar}
          title={collapsed ? '展开侧栏' : '收起侧栏'}
          aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
        >
          <PanelIcon />
        </button>
      </div>

      <button
        type="button"
        className="appSidebarNew"
        onClick={() => { void actions.newSession().catch(() => { /* 失败已提示 */ }); }}
      >
        <EditIcon />
        开启新对话
      </button>

      <div className="appSidebarScroll">
        {groups.length === 0 ? (
          <div className="appEmpty">
            <div className="appEmptyTitle">还没有会话</div>
            <div className="appEmptyHint">点上面的「开启新对话」，或者直接在输入框里提问。</div>
          </div>
        ) : groups.map(group => (
          <Fragment key={group.label}>
            <div className="appSidebarGroup">{group.label}</div>
            <Stagger>
              {group.items.map(session => {
                const rowOpen = open?.kind === 'row' && open.sessionId === session.id;
                const isPinned = pinned.includes(session.id);
                return (
                  <div className="appNavItem" key={session.id} data-menu-open={rowOpen}>
                    <button
                      type="button"
                      className="appNavRow"
                      data-current={session.id === currentId}
                      title={`${session.path} · ${session.modified} · ${session.messageCount} 条消息`}
                      onClick={() => { resume(session); }}
                    >
                      <span className="appNavTitle">{session.name || '新会话'}</span>
                      {group.label === '置顶' ? null : <span className="appNavMeta">{metaOf(session)}</span>}
                    </button>
                    <button
                      type="button"
                      className="appNavAction"
                      data-menu-trigger="true"
                      title="更多"
                      aria-haspopup="menu"
                      aria-expanded={rowOpen}
                      onClick={() => { setOpen(rowOpen ? null : { kind: 'row', sessionId: session.id }); }}
                    >
                      ···
                    </button>
                    {rowOpen ? (
                      <div className="appNavMenu" data-menu-surface="true" role="menu">
                        <button
                          type="button"
                          role="menuitem"
                          className="appMenuRow"
                          onClick={() => {
                            actions.togglePinned(session.id);
                            setOpen(null);
                          }}
                        >
                          {isPinned ? '取消置顶' : '置顶'}
                          <span className="appMenuHint">{isPinned ? '移出置顶' : '固定到最前'}</span>
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </Stagger>
          </Fragment>
        ))}
      </div>

      <div className="appSidebarUser">
        <span className="appSidebarAvatar" aria-hidden="true" />
        <span className="appSidebarUserName" title={username || '未登录 Bangumi'}>
          {username || '未登录'}
        </span>
        <button
          type="button"
          className="appIconButton"
          title="工具管理"
          aria-label="工具管理"
          onClick={() => { void navigate(PATH.tools); }}
        >
          <WrenchIcon />
        </button>
        <button
          type="button"
          className="appIconButton"
          title="设置"
          aria-label="设置"
          onClick={() => { void actions.openSettings(null).catch(() => { /* 失败已提示 */ }); }}
        >
          <GearIcon />
        </button>
      </div>
    </aside>
  );
}
