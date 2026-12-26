/**
 * 我的 Bangumi 主页
 *
 * 职责：装配海报墙、下载队列与右侧抽屉，维护分类与搜索。
 * 边界：只读 store；请求与写入都走操作层。
 */
import { Dialog, Skeleton } from '@noir/ui';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode
} from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';
import { usePlayback } from '../../../../components/me/PlaybackProvider';
import { useActions, useAppSelector } from '../../../../store';
import type {
  MyCollectionItem,
  ResourceListView,
  SubscriptionRelease
} from '../../../../types/protocol';
import { createAgeOpener } from '../../../../utils/age/ageOpener';
import { createAgeController, type AgeController } from '../../../../utils/age/ageResolve';
import { libraryTiles, subscriptionTiles, titleOf, type MeTile } from '../../../../utils/meLibrary';
import { relativeTimeLabel } from '../../../../utils/relativeTime';
import { ProfileForm } from '../dialog/ProfileForm';
import { MeChoosePanel } from './MeChoosePanel';
import { MeHeader, type MeChipState } from './MeHeader';
import { MeLibrary } from './MeLibrary';
import { MePosterCard } from './MePosterCard';
import { MeQueue, type MeQueueFilter } from './MeQueue';
import { MeResourcePanel } from './MeResourcePanel';
import { MeSheet } from './MeSheet';
import { MeSubscribePanel } from './MeSubscribePanel';
import { MeTabs, type MeTab, type MeTabItem } from './MeTabs';

import '../../styles/me.css';

/** 抽屉里的一屏 */
type MeScreen =
  { kind: 'detail'; bgmId: number } | { kind: 'rule'; bgmId: number } | { kind: 'choose' };

/** 取错误文案 */
const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : '请求失败。';

/** 收藏条目转统一形状 */
function flattenCollections(
  view: { doing: { items: MyCollectionItem[] }; wish: { items: MyCollectionItem[] } } | null
): MyCollectionItem[] {
  if (view === null) return [];
  return [...view.doing.items, ...view.wish.items];
}

/** 按中文名与原名搜索 */
function matchTile(tile: MeTile, query: string): boolean {
  if (query === '') return true;
  const needle = query.trim().toLowerCase();
  if (needle === '') return true;
  return (
    tile.name.toLowerCase().includes(needle) ||
    tile.nameCn.toLowerCase().includes(needle) ||
    titleOf(tile).toLowerCase().includes(needle)
  );
}

/** 我的 Bangumi 主页 */
export function MeView(): ReactNode {
  const actions = useActions();
  const view = useAppSelector(state => state.me.view);
  const loading = useAppSelector(state => state.me.loading);
  const error = useAppSelector(state => state.me.error);
  const subscriptions = useAppSelector(state => state.me.subscriptions);
  const subsLoading = useAppSelector(state => state.me.subscriptionsLoading);
  const subsError = useAppSelector(state => state.me.subscriptionsError);
  const subscriptionsAt = useAppSelector(state => state.me.subscriptionsAt);
  const downloads = useAppSelector(state => state.me.downloads);
  const downloadsError = useAppSelector(state => state.me.downloadsError);
  const busy = useAppSelector(state => state.me.busy);

  const [libraryCount, setLibraryCount] = useState<number | null>(null);
  const [tab, setTab] = useState<MeTab>('doing');
  const [query, setQuery] = useState('');
  const [queueFilter, setQueueFilter] = useState<MeQueueFilter>('all');
  const [screens, setScreens] = useState<MeScreen[]>([]);
  const { playing } = usePlayback();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const settingsOpen = useAppSelector(state => state.ui.settingsOpen);
  const [releaseErrors, setReleaseErrors] = useState<Record<string, string>>({});
  const [resource, setResource] = useState<{
    bgmId: number | null;
    loading: boolean;
    view: ResourceListView | null;
    error: string | null;
  }>({ bgmId: null, loading: false, view: null, error: null });
  const resourceTicket = useRef(0);
  const pageRef = useRef<HTMLDivElement>(null);
  const ageRef = useRef<AgeController | null>(null);
  ageRef.current ??= createAgeController({
    request: (request, signal) => actions.resolveAge(request, signal),
    opener: createAgeOpener()
  });
  const ageController = ageRef.current;
  const ageState = useSyncExternalStore(
    ageController.subscribe,
    ageController.getState,
    ageController.getState
  );

  useEffect(
    () => () => {
      ageController.dispose();
    },
    [ageController]
  );

  /** 切分类时回到顶部，避免短列表停在半空 */
  useEffect(() => {
    pageRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  const records = useMemo(() => downloads?.records ?? [], [downloads]);
  const collectionItems = useMemo(() => flattenCollections(view), [view]);
  const doingTiles = useMemo(
    () => libraryTiles(view?.doing.items ?? [], subscriptions ?? [], records),
    [view, subscriptions, records]
  );
  const wishTiles = useMemo(
    () => libraryTiles(view?.wish.items ?? [], subscriptions ?? [], records),
    [view, subscriptions, records]
  );
  const subscribedTiles = useMemo(
    () => subscriptionTiles(subscriptions ?? [], collectionItems, records),
    [subscriptions, collectionItems, records]
  );
  const tileIndex = useMemo(() => {
    const index = new Map<number, MeTile>();
    for (const tile of subscribedTiles) index.set(tile.bgmId, tile);
    for (const tile of doingTiles) index.set(tile.bgmId, tile);
    for (const tile of wishTiles) index.set(tile.bgmId, tile);
    return index;
  }, [doingTiles, subscribedTiles, wishTiles]);
  const allTiles = useMemo(() => [...tileIndex.values()], [tileIndex]);
  const queueQuery = tab === 'queue' ? query.trim().toLowerCase() : '';
  const queueRecords = queueQuery
    ? records.filter(record => record.title.toLowerCase().includes(queueQuery))
    : records;
  const settings = downloads?.settings ?? null;
  const configured = settings?.configured === true;
  const libraryRevision = JSON.stringify([
    settings?.downloadRoot,
    records.filter(item => item.status === 'completed').map(item => item.releaseId)
  ]);
  useEffect(() => {
    setLibraryCount(null);
  }, [libraryRevision]);
  const now = Date.now();
  const syncedAt = Math.max(view?.fetchedAt ?? 0, subscriptionsAt ?? 0);
  const syncing = loading || subsLoading || busy.sync === true;
  const accountName = view?.nickname ?? view?.username ?? '';

  /** 用最近一次成功读取的时间做同步文案 */
  const stamp =
    syncedAt === 0
      ? '还没有同步'
      : `${relativeTimeLabel(new Date(syncedAt).toISOString(), now)}同步`;

  /** 下载器状态语气 */
  const chip: MeChipState = ((): MeChipState => {
    if (!settings?.configured) return 'off';
    if (settings.connection.state === 'connected') return 'connected';
    if (settings.connection.state === 'failed') return 'failed';
    return 'idle';
  })();
  const chipText = chip === 'failed' ? 'qBittorrent 未连接' : 'qBittorrent';

  /** 载入一部番剧的可用资源 */
  const loadResource = useCallback(
    (bgmId: number): void => {
      const ticket = resourceTicket.current + 1;
      resourceTicket.current = ticket;
      setResource(current => ({
        bgmId,
        loading: true,
        view: current.bgmId === bgmId ? current.view : null,
        error: null
      }));
      void actions
        .loadResources(bgmId)
        .then(result => {
          if (resourceTicket.current !== ticket) return;
          setResource({ bgmId, loading: false, view: result, error: null });
        })
        .catch(failure => {
          if (resourceTicket.current !== ticket) return;
          setResource({ bgmId, loading: false, view: null, error: messageOf(failure) });
        });
    },
    [actions]
  );

  const loaderRef = useRef(loadResource);
  useEffect(() => {
    loaderRef.current = loadResource;
  }, [loadResource]);

  const top = screens[screens.length - 1];
  const detailScreen =
    top?.kind === 'detail' ? top : (screens.find(screen => screen.kind === 'detail') ?? null);
  const detailBgmId = detailScreen?.kind === 'detail' ? detailScreen.bgmId : null;

  useEffect(() => {
    if (detailBgmId === null) return;
    loaderRef.current(detailBgmId);
  }, [detailBgmId]);

  useEffect(() => {
    ageController.invalidate();
  }, [detailBgmId, ageController]);

  useEffect(() => {
    if (settingsOpen) ageController.invalidate();
  }, [settingsOpen, ageController]);

  /** 打开详情 */
  const openDetail = (bgmId: number): void => {
    ageController.invalidate();
    setReleaseErrors({});
    setScreens(current => {
      const last = current[current.length - 1];
      if (last?.kind === 'detail' && last.bgmId === bgmId) return current;
      return [...current, { kind: 'detail', bgmId }];
    });
    setSheetOpen(true);
  };
  /** 打开订阅设置 */
  const openRule = (bgmId: number): void => {
    ageController.invalidate();
    setScreens(current => [...current, { kind: 'rule', bgmId }]);
    setSheetOpen(true);
  };
  /** 打开选择番剧 */
  const openChoose = (): void => {
    ageController.invalidate();
    setScreens([{ kind: 'choose' }]);
    setSheetOpen(true);
  };
  /** 关闭抽屉 */
  const closeSheet = (): void => {
    ageController.invalidate();
    resourceTicket.current += 1;
    setSheetOpen(false);
  };
  /** 返回上一屏 */
  const backSheet = (): void => {
    ageController.invalidate();
    setScreens(current => (current.length > 1 ? current.slice(0, -1) : current));
    if (screens.length <= 1) closeSheet();
  };

  /** 同步：按当前分类决定刷新什么 */
  const sync = (): void => {
    if (tab === 'queue') {
      void actions.loadDownloads();
      return;
    }
    if (tab === 'subs') {
      void actions.refreshSubscriptions().catch(() => {
        /* 失败留在订阅错误条里 */
      });
      return;
    }
    void actions.loadMyCollections();
    void actions.loadSubscriptions();
  };

  /** 清除上一次提交错误 */
  const clearReleaseError = (release: SubscriptionRelease): void => {
    setReleaseErrors(current => {
      if (current[release.releaseId] === undefined) return current;
      const next = { ...current };
      delete next[release.releaseId];
      return next;
    });
  };

  /** 下载一条资源 */
  const download = (tile: MeTile, release: SubscriptionRelease): void => {
    clearReleaseError(release);
    void actions
      .downloadRelease(tile.bgmId, release.releaseId, {
        title: titleOf(tile),
        image: tile.image
      })
      .then(result => {
        if (result.record.status !== 'failed') return;
        setReleaseErrors(current => ({
          ...current,
          [release.releaseId]: result.record.error ?? '添加下载失败。'
        }));
      })
      .catch((failure: unknown) => {
        setReleaseErrors(current => ({ ...current, [release.releaseId]: messageOf(failure) }));
      });
  };

  /** 重试一条资源 */
  const retry = (release: SubscriptionRelease): void => {
    clearReleaseError(release);
    void actions
      .retryDownload(release.releaseId)
      .then(result => {
        if (result.record.status === 'failed') {
          setReleaseErrors(current => ({
            ...current,
            [release.releaseId]: result.record.error ?? '重试失败。'
          }));
        }
      })
      .catch((failure: unknown) => {
        setReleaseErrors(current => ({ ...current, [release.releaseId]: messageOf(failure) }));
      });
  };

  /** 检查更新：订阅走宿主检查，未订阅重读资源 */
  const check = (tile: MeTile): void => {
    if (tile.subscription === null) {
      loadResource(tile.bgmId);
      return;
    }
    const ticket = resourceTicket.current;
    void actions
      .checkSubscriptionNow(tile.bgmId)
      .then(result => {
        if (result.error !== null) actions.notice(result.error);
        else if (result.added > 0) actions.notice(`检查完成，新增 ${result.added} 个下载。`);
        if (ticket === resourceTicket.current) loadResource(tile.bgmId);
      })
      .catch((failure: unknown) => {
        actions.notice(messageOf(failure));
      });
  };

  /** 打开下载设置 */
  const openDownloadSettings = (): void => {
    void actions.openSettings('download');
  };

  /** 切到下载分类 */
  const showQueue = (): void => {
    setQuery('');
    setQueueFilter('all');
    setTab('queue');
  };

  const counts = {
    doing: view?.doing.total ?? view?.doing.items.length ?? 0,
    wish: view?.wish.total ?? view?.wish.items.length ?? 0,
    subs: subscriptions?.length ?? 0,
    queue: queueRecords.length
  };
  const tabs: MeTabItem[] = [
    { id: 'doing', label: '在看', count: counts.doing },
    { id: 'wish', label: '想看', count: counts.wish },
    { id: 'subs', label: '订阅', count: counts.subs },
    { id: 'queue', label: '下载', count: counts.queue },
    { id: 'library', label: '本地资源', count: libraryCount }
  ];
  const lensTiles = tab === 'doing' ? doingTiles : tab === 'wish' ? wishTiles : [];
  const visibleTiles =
    tab === 'subs'
      ? subscribedTiles.filter(tile => matchTile(tile, query))
      : lensTiles.filter(tile => matchTile(tile, query));
  const busyKeys = useMemo(() => new Set(Object.keys(busy)), [busy]);

  /** 内容区的空状态与错误 */
  const renderError = (text: string | null, retryAction: () => void): ReactNode =>
    text === null ? null : (
      <div className="meInlineBlock">
        <p className="meInlineError">
          <MeIcon name="alert" size={14} />
          {text}
        </p>
        <button type="button" className="mePlain" onClick={retryAction}>
          <MeIcon name="retry" size={14} />
          重试
        </button>
      </div>
    );

  /** 海报墙 */
  const renderShelf = (): ReactNode => {
    if (tab === 'subs' ? subscriptions === null && subsLoading : view === null && loading) {
      return (
        <div className="meGrid" aria-busy="true" aria-label="正在加载收藏">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(index => (
            <div className="meSkeletonTile" key={index}>
              <Skeleton shape="block" className="meSkeletonPoster" />
              <Skeleton className="meSkeletonLine" />
              <Skeleton className="meSkeletonLine meShortLine" />
            </div>
          ))}
        </div>
      );
    }
    if (tab !== 'subs' && view !== null && view.username === null) {
      return (
        <div className="meEmpty">
          <p>还没有绑定 Bangumi 账号，绑定后这里会显示你的在看与想看。</p>
          <button
            type="button"
            className="mePrimary"
            onClick={() => {
              setAccountOpen(true);
            }}
          >
            账号设置
          </button>
        </div>
      );
    }
    if (visibleTiles.length === 0) {
      if (query !== '') {
        return (
          <div className="meEmpty">
            <p>没有找到匹配「{query}」的番剧。</p>
            <button
              type="button"
              className="mePlain"
              onClick={() => {
                setQuery('');
              }}
            >
              清空搜索
            </button>
          </div>
        );
      }
      return (
        <div className="meEmpty">
          <p>
            {tab === 'subs' ? '还没有订阅。点海报下方的「订阅」开始追更。' : '这个分类还没有动画。'}
          </p>
        </div>
      );
    }
    return (
      <div className="meGrid">
        {visibleTiles.map((tile, index) => (
          <MePosterCard
            key={tile.bgmId}
            eager={index < 5}
            tile={tile}
            onOpen={() => {
              openDetail(tile.bgmId);
            }}
            onSubscribe={() => {
              openRule(tile.bgmId);
            }}
            onShowDownloads={showQueue}
          />
        ))}
      </div>
    );
  };

  /** 当前抽屉的标题 */
  const sheetTitle =
    top === undefined
      ? ''
      : top.kind === 'choose'
        ? '选择番剧'
        : top.kind === 'rule'
          ? tileIndex.get(top.bgmId)?.subscription === null
            ? '添加订阅'
            : '订阅设置'
          : '番剧资源';

  /** 抽屉当前内容 */
  const renderScreen = (): ReactNode => {
    if (top === undefined) return null;
    if (top.kind === 'choose') {
      return (
        <MeChoosePanel
          tiles={allTiles}
          onPick={bgmId => {
            openDetail(bgmId);
          }}
        />
      );
    }
    const tile = tileIndex.get(top.bgmId) ?? null;
    if (tile === null) {
      return <p className="meEmptyNote">这部番剧已经不在收藏或订阅里。</p>;
    }
    if (top.kind === 'rule') {
      return (
        <MeSubscribePanel
          key={tile.bgmId}
          tile={tile}
          configured={configured}
          downloadRoot={settings?.downloadRoot ?? ''}
          onDone={message => {
            actions.notice(message);
            closeSheet();
          }}
          onClose={() => {
            backSheet();
          }}
          onOpenSettings={openDownloadSettings}
        />
      );
    }
    return (
      <MeResourcePanel
        key={tile.bgmId}
        tile={tile}
        resources={resource.bgmId === tile.bgmId ? resource.view : null}
        loading={resource.bgmId !== tile.bgmId || resource.loading}
        error={resource.bgmId === tile.bgmId ? resource.error : null}
        checking={busy[`check:${tile.bgmId}`] === true}
        configured={configured}
        records={records}
        busyKeys={busyKeys}
        releaseErrors={releaseErrors}
        age={ageState}
        onReload={() => {
          loadResource(tile.bgmId);
        }}
        onCheck={() => {
          check(tile);
        }}
        onSubscribe={() => {
          openRule(tile.bgmId);
        }}
        onAgePlay={() => {
          ageController.startAuto({
            bgmId: tile.bgmId,
            nameCn: tile.nameCn,
            name: tile.name,
            year: tile.year
          });
        }}
        onAgeSearch={keyword => {
          ageController.search(keyword);
        }}
        onAgeSelect={ageId => {
          ageController.select(ageId);
        }}
        onAgeRetry={() => {
          ageController.retry();
        }}
        onAgeRematch={() => {
          ageController.rematch();
        }}
        onAgeCancel={() => {
          ageController.cancel();
        }}
        onDownload={release => {
          download(tile, release);
        }}
        onRetry={release => {
          retry(release);
        }}
        onCopyResult={success =>
          actions.notice(success ? '磁力链接已复制。' : '复制失败，请手动选择链接。')
        }
        onOpenTask={() => {
          closeSheet();
          showQueue();
        }}
        onOpenSettings={openDownloadSettings}
      />
    );
  };

  const renderQueue = (): ReactNode => (
    <>
      {renderError(downloadsError, () => {
        void actions.loadDownloads();
      })}
      <MeQueue
        records={queueRecords}
        query={queueQuery}
        filter={queueFilter}
        onFilter={setQueueFilter}
        configured={configured}
        connected={chip === 'connected'}
        busyKeys={busyKeys}
        onAdd={openChoose}
        onOpenSettings={openDownloadSettings}
        onReconnect={() => {
          void actions.checkDownloadConnection().catch((failure: unknown) => {
            actions.notice(messageOf(failure));
          });
        }}
      />
    </>
  );

  return (
    <section className="meView" data-sheet={sheetOpen}>
      <div className="mePage" ref={pageRef}>
        <div className="meWrap">
          <MeHeader
            stamp={stamp}
            syncing={syncing}
            onSync={sync}
            chip={chip}
            chipText={chipText}
            onOpenSettings={openDownloadSettings}
            avatar={view?.avatar ?? null}
            accountName={accountName}
            onOpenAccount={() => {
              setAccountOpen(true);
            }}
          />
          <MeTabs
            items={tabs}
            current={tab}
            onPick={next => {
              if (next !== tab) setQuery('');
              setTab(next);
            }}
            query={query}
            onQuery={setQuery}
            searchPlaceholder={
              tab === 'queue' ? '搜索任务' : tab === 'library' ? '搜索番名或文件' : '搜索番剧'
            }
          />
          <div className="meStage" key={`${tab}:${tab === 'queue' ? queueFilter : ''}`}>
            {tab === 'library' ? (
              <MeLibrary
                revision={libraryRevision}
                query={query}
                root={settings?.downloadRoot}
                onCount={setLibraryCount}
                onSettings={openDownloadSettings}
              />
            ) : tab === 'queue' ? (
              renderQueue()
            ) : (
              <>
                {renderError(tab === 'subs' ? subsError : error, () => {
                  if (tab === 'subs') {
                    void actions.loadSubscriptions();
                    return;
                  }
                  void actions.loadMyCollections();
                })}
                {renderShelf()}
              </>
            )}
          </div>
        </div>
      </div>
      <MeSheet
        suspended={settingsOpen || playing}
        open={sheetOpen}
        title={sheetTitle}
        depth={screens.length}
        onBack={backSheet}
        onClose={closeSheet}
        onExited={() => {
          setScreens([]);
          setReleaseErrors({});
        }}
      >
        {renderScreen()}
      </MeSheet>
      {accountOpen ? (
        <Dialog
          open
          className="meDialog"
          title="我的 Bangumi 账号"
          onClose={() => {
            setAccountOpen(false);
          }}
        >
          <ProfileForm
            onDone={() => {
              setAccountOpen(false);
            }}
          />
        </Dialog>
      ) : null}
    </section>
  );
}
