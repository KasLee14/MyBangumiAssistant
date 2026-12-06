/**
 * 我的 Bangumi 主页
 *
 * 职责：展示账号、动画在看与想看，并触发同步。
 * 边界：只读 store，拉取与开弹窗走操作层。
 */
import { useState, type ReactNode } from 'react';
import type { MyCollectionItem } from '../../../../types/protocol';
import { useActions, useAppSelector } from '../../../../store';
import { Poster } from '../../../../components/views/parts/Poster';
import { relativeTimeLabel } from '../../utils/relativeTime';
import { Modal } from '../dialog/Modal';
import { ProfileForm } from '../dialog/ProfileForm';

/** 主页页签 */
type MeTab = 'doing' | 'wish';

/** 账号人形图标 */
function UserIcon(): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5.5 20c.7-3.4 3.4-5.2 6.5-5.2s5.8 1.8 6.5 5.2" />
    </svg>
  );
}

/** 刷新图标 */
function RefreshIcon(): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v6h-6" />
    </svg>
  );
}

/** 收藏行 */
function MeRow({ item, tab }: { item: MyCollectionItem; tab: MeTab }): ReactNode {
  const title = item.nameCn !== '' ? item.nameCn : item.name;
  const secondary = item.nameCn !== '' && item.name !== item.nameCn ? item.name : '';
  const url = `https://bgm.tv/subject/${item.subjectId}`;
  const day = item.updatedAt === null ? '' : item.updatedAt.slice(0, 10);
  return (
    <li className="meRow">
      <a className="mePoster" href={url} target="_blank" rel="noreferrer">
        <Poster src={item.image} name={title} />
      </a>
      <div className="meRowBody">
        <a className="meRowTitle" href={url} target="_blank" rel="noreferrer">
          <span>{title}</span>
          {secondary === '' ? null : <span className="meRowCn">{secondary}</span>}
        </a>
        <div className="meRowMeta">
          <span className="meChip" data-kind={tab}>{tab === 'doing' ? '在看' : '想看'}</span>
          {day === '' ? null : <span>{day}</span>}
        </div>
      </div>
    </li>
  );
}

/** 已连接账号卡 */
function MeAccount({ username, nickname, avatar, doing, wish, synced }: {
  username: string;
  nickname: string | null;
  avatar: string | null;
  doing: number | null;
  wish: number | null;
  synced: string;
}): ReactNode {
  const [failed, setFailed] = useState(false);
  const broken = avatar === null || failed;
  return (
    <div className="meAccount">
      <span className="meAvatar">
        {broken ? <UserIcon /> : <img src={avatar} alt="" loading="lazy" onError={() => { setFailed(true); }} />}
      </span>
      <div className="meIdentity">
        <div className="meName">{nickname ?? username}</div>
        <div className="meMeta">{username} · 上次同步 {synced} · 来自公开动画收藏</div>
      </div>
      <div className="meStats">
        <div className="meStat"><b>{doing === null ? '—' : doing}</b><span>在看</span></div>
        <div className="meStat"><b>{wish === null ? '—' : wish}</b><span>想看</span></div>
      </div>
    </div>
  );
}

/** 主页骨架屏 */
function MeSkeleton(): ReactNode {
  return (
    <div className="meSkeleton" aria-hidden="true">
      <div className="meSkeletonAccount">
        <span className="meSkeletonAvatar" />
        <span className="meSkeletonLines">
          <span className="meSkeletonLine" data-width="short" />
          <span className="meSkeletonLine" data-width="long" />
        </span>
      </div>
      {[0, 1, 2, 3, 4].map(index => (
        <div className="meSkeletonRow" key={index}>
          <span className="meSkeletonPoster" />
          <span className="meSkeletonLines">
            <span className="meSkeletonLine" data-width="long" />
            <span className="meSkeletonLine" data-width="short" />
          </span>
        </div>
      ))}
    </div>
  );
}

/** 未连接空状态 */
function MeEmpty({ onSetup }: { onSetup(): void }): ReactNode {
  return (
    <div className="meEmptyCard">
      <span className="meEmptyIcon"><UserIcon /></span>
      <div className="meEmptyTitle">还没有账号信息</div>
      <p className="meEmptyDesc">填主页地址最后一段（bgm.tv/user/ 后面那个）。只读，不会改动你的收藏。</p>
      <button type="button" className="meEmptyBtn" onClick={onSetup}>账号设置</button>
    </div>
  );
}

/** 我的 Bangumi 主页 */
export function MeView(): ReactNode {
  const actions = useActions();
  const view = useAppSelector(state => state.me.view);
  const loading = useAppSelector(state => state.me.loading);
  const error = useAppSelector(state => state.me.error);
  const [tab, setTab] = useState<MeTab>('doing');
  const [accountOpen, setAccountOpen] = useState(false);
  const username = view === null ? null : view.username;
  const lane = view === null ? null : (tab === 'doing' ? view.doing : view.wish);
  const synced = view === null ? '' : relativeTimeLabel(new Date(view.fetchedAt).toISOString(), Date.now());
  const total = lane === null ? null : lane.total ?? lane.items.length;
  const sync = (): void => { void actions.loadMyCollections(); };
  const openAccount = (): void => { setAccountOpen(true); };
  const closeAccount = (): void => { setAccountOpen(false); };
  return (
    <section className="meView">
      <div className="mePanel">
        <header className="meHead">
          <div className="meHeadText">
            <h1 className="meTitle">我的 Bangumi</h1>
            <p className="meSub">动画收藏 · 只读{username === null ? '' : ` · 账号 ${username}`}</p>
          </div>
          <div className="meActions">
            {username === null ? null : (
              <button type="button" className="meAccountBtn" onClick={openAccount}>
                <UserIcon />
                账号设置
              </button>
            )}
            <button type="button" className="meSync" disabled={loading || username === null} aria-busy={loading} onClick={sync}>
              <RefreshIcon />
              {loading && view !== null ? '同步中…' : '同步最新数据'}
            </button>
          </div>
        </header>
        {error === null ? null : <p className="meError">{error}</p>}
        {view === null ? (
          <MeSkeleton />
        ) : username === null || lane === null ? (
          <MeEmpty onSetup={openAccount} />
        ) : (
          <>
            <MeAccount
              username={username}
              nickname={view.nickname}
              avatar={view.avatar}
              doing={view.doing.total}
              wish={view.wish.total}
              synced={synced}
            />
            <div className="meTabs" role="tablist">
              <button
                type="button"
                role="tab"
                className="meTab"
                data-active={tab === 'doing'}
                onClick={() => { setTab('doing'); }}
              >
                在看<em>{view.doing.total ?? view.doing.items.length}</em>
              </button>
              <button
                type="button"
                role="tab"
                className="meTab"
                data-active={tab === 'wish'}
                onClick={() => { setTab('wish'); }}
              >
                想看<em>{view.wish.total ?? view.wish.items.length}</em>
              </button>
            </div>
            <ul className="meList">
              {lane.items.map(item => <MeRow key={item.subjectId} item={item} tab={tab} />)}
            </ul>
            {lane.items.length === 0 ? (
              <p className="meNote">这个状态还没有条目。</p>
            ) : (
              <p className="meNote">
                仅展示最近更新的 {lane.items.length} 部 · 共 {total ?? lane.items.length} 部
              </p>
            )}
          </>
        )}
      </div>
      {accountOpen ? (
        <Modal title="我的 Bangumi 账号" onClose={closeAccount}>
          <ProfileForm onDone={closeAccount} />
        </Modal>
      ) : null}
    </section>
  );
}
