/**
 * 番剧资源详情
 *
 * 职责：展示番剧信息、订阅摘要、资源筛选与同集版本比选。
 * 边界：数据与动作都由容器给，只留筛选、选集与排序这类局部状态。
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent
} from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';
import { MeAgePanel } from '../../../../components/me/MeAgePanel';
import type {
  DownloadRecord,
  ResourceListView,
  SubscriptionItem,
  SubscriptionRelease
} from '../../../../types/protocol';
import type { AgeState } from '../../../../utils/age/ageResolve';
import {
  episodeLabel,
  filterReleases,
  groupByEpisode,
  matchesSubscription,
  pickEpisodeKey,
  recordOfRelease,
  sortReleasesBySize,
  subscriptionSummary,
  titleOf,
  yearLabel,
  type MeReleaseGroup,
  type MeTile
} from '../../../../utils/meLibrary';
import { relativeTimeLabel } from '../../../../utils/relativeTime';
import { MeReleaseRow } from './MeReleaseRow';

/** 一份资源的偏好分 */
function scoreOf(
  release: SubscriptionRelease,
  subscription: SubscriptionItem | null,
  records: readonly DownloadRecord[]
): number {
  const record = recordOfRelease(records, release.releaseId);
  if (record !== null && record.status !== 'failed') return 4;
  if (matchesSubscription(release, subscription)) return 3;
  if (record !== null) return 2;
  return 1;
}

/** 集数按钮短文 */
function episodeButtonLabel(group: MeReleaseGroup): string {
  if (group.episodeNumber !== null) return String(group.episodeNumber);
  if (group.episode !== null && group.episode !== '') return group.episode;
  return '—';
}

/** 资源详情 */
export function MeResourcePanel({
  tile,
  resources,
  loading,
  error,
  checking,
  configured,
  records,
  busyKeys,
  releaseErrors,
  age,
  onReload,
  onCheck,
  onSubscribe,
  onAgePlay,
  onAgeSearch,
  onAgeSelect,
  onAgeRetry,
  onAgeRematch,
  onAgeCancel,
  onDownload,
  onCopy,
  onOpenTask,
  onRetry,
  onOpenSettings
}: {
  tile: MeTile;
  resources: ResourceListView | null;
  loading: boolean;
  error: string | null;
  checking: boolean;
  configured: boolean;
  records: readonly DownloadRecord[];
  busyKeys: ReadonlySet<string>;
  releaseErrors: Readonly<Record<string, string>>;
  age: AgeState;
  onReload(): void;
  onCheck(): void;
  onSubscribe(): void;
  onAgePlay(): void;
  onAgeSearch(keyword: string): void;
  onAgeSelect(ageId: string): void;
  onAgeRetry(): void;
  onAgeRematch(): void;
  onAgeCancel(): void;
  onDownload(release: SubscriptionRelease): void;
  onCopy(release: SubscriptionRelease): void;
  onOpenTask(): void;
  onRetry(release: SubscriptionRelease): void;
  onOpenSettings(): void;
}): ReactNode {
  const [group, setGroup] = useState('');
  const [resolution, setResolution] = useState('');
  const [selectedKey, setSelectedKey] = useState('');
  const [sort, setSort] = useState<'default' | 'size'>('default');
  const [brokenCover, setBrokenCover] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const subheadRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const previousKeyRef = useRef<string | null>(null);
  const suppressPickerClickRef = useRef(false);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const title = titleOf(tile);
  const subscription = tile.subscription;
  const options = resources;
  const visibleReleases = useMemo(
    () => filterReleases(options?.releases ?? [], { group, resolution }),
    [group, options, resolution]
  );
  const groups = useMemo(
    () => groupByEpisode(visibleReleases, release => scoreOf(release, subscription, records)),
    [records, subscription, visibleReleases]
  );
  const total = visibleReleases.length;
  const filtered = group !== '' || resolution !== '';
  const settled = !loading || options !== null;
  const activeKey = settled ? pickEpisodeKey(groups, selectedKey) : selectedKey;
  const activeGroup = groups.find(item => item.key === activeKey) ?? null;
  const versions = useMemo(() => {
    if (activeGroup === null) return [];
    const ordered = [activeGroup.preferred, ...activeGroup.others];
    return sort === 'size' ? sortReleasesBySize(ordered) : ordered;
  }, [activeGroup, sort]);
  const checked =
    subscription?.lastCheckedAt == null
      ? ''
      : `上次检查 ${relativeTimeLabel(new Date(subscription.lastCheckedAt).toISOString(), Date.now())}`;
  const loadingAge = age.phase === 'loading';
  const cover = tile.image !== null && brokenCover !== tile.image ? tile.image : null;

  useEffect(() => {
    if (settled && activeKey !== selectedKey) setSelectedKey(activeKey);
  }, [activeKey, selectedKey, settled]);

  useEffect(() => {
    const head = headRef.current;
    const detail = detailRef.current;
    if (head === null || detail === null) return;
    const update = (): void => {
      detail.style.setProperty('--me-res-head-height', `${head.getBoundingClientRect().height}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(head);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const picker = pickerRef.current;
    if (picker === null) return;
    const selected = picker.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (selected === null) return;
    const pickerBox = picker.getBoundingClientRect();
    const buttonBox = selected.getBoundingClientRect();
    if (buttonBox.left < pickerBox.left) {
      picker.scrollLeft -= pickerBox.left - buttonBox.left + 4;
    } else if (buttonBox.right > pickerBox.right) {
      picker.scrollLeft += buttonBox.right - pickerBox.right + 4;
    }
  }, [activeKey, groups.length]);

  useEffect(() => {
    if (previousKeyRef.current === null) {
      previousKeyRef.current = activeKey;
      return;
    }
    if (previousKeyRef.current === activeKey) return;
    previousKeyRef.current = activeKey;
    const list = listRef.current;
    const head = headRef.current;
    const picker = pickerRef.current;
    const subhead = subheadRef.current;
    if (list === null || head === null || picker === null || subhead === null) return;
    const body = list.closest<HTMLElement>('.meSheetBody');
    const first = list.firstElementChild;
    if (body === null || first === null) return;
    const bodyBox = body.getBoundingClientRect();
    const firstBox = first.getBoundingClientRect();
    const stickyBottom = Math.max(
      head.getBoundingClientRect().bottom,
      picker.getBoundingClientRect().bottom
    );
    if (firstBox.top >= stickyBottom + 4 && firstBox.bottom <= bodyBox.bottom - 4) return;
    const delta = subhead.getBoundingClientRect().top - (stickyBottom + 4);
    body.scrollTo({ top: body.scrollTop + delta });
  }, [activeKey]);

  const clearFilters = (): void => {
    setGroup('');
    setResolution('');
  };

  useEffect(
    () => () => {
      dragCleanupRef.current?.();
    },
    []
  );

  const startPickerDrag = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    dragCleanupRef.current?.();
    const picker = event.currentTarget;
    const drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: picker.scrollLeft,
      moved: false
    };
    const move = (moveEvent: PointerEvent): void => {
      if (moveEvent.pointerId !== drag.pointerId) return;
      const delta = moveEvent.clientX - drag.startX;
      if (!drag.moved && Math.abs(delta) < 5) return;
      if (!drag.moved) {
        drag.moved = true;
        picker.dataset.dragging = 'true';
      }
      moveEvent.preventDefault();
      picker.scrollLeft = drag.startScroll - delta;
    };
    const finish = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      dragCleanupRef.current = null;
      if (drag.moved) {
        suppressPickerClickRef.current = true;
        delete picker.dataset.dragging;
        window.setTimeout(() => {
          suppressPickerClickRef.current = false;
        }, 0);
      }
    };
    dragCleanupRef.current = finish;
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  const suppressPickerClick = (event: ReactMouseEvent<HTMLDivElement>): void => {
    if (!suppressPickerClickRef.current) return;
    suppressPickerClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div className="meDetail" ref={detailRef}>
      <header className="meIdent">
        <button
          type="button"
          className="meIdentPlay"
          aria-label={loadingAge ? '匹配中…' : '在线播放'}
          title={loadingAge ? '匹配中…' : '在线播放'}
          data-spin={loadingAge}
          disabled={loadingAge}
          onClick={onAgePlay}
        >
          {cover === null ? (
            <span className="meIdentFallback" aria-hidden="true">
              {title.slice(0, 1)}
            </span>
          ) : (
            <img
              src={cover}
              alt=""
              loading="lazy"
              onError={() => {
                setBrokenCover(tile.image);
              }}
            />
          )}
          <span className="meIdentPlayText" aria-hidden="true">
            <MeIcon name={loadingAge ? 'loader' : 'play'} size={15} />
            {loadingAge ? '匹配中…' : '在线播放'}
          </span>
        </button>
        <div className="meIdentText">
          <div className="meIdentMeta">
            <span>{yearLabel(tile.year) === '' ? '年份未知' : yearLabel(tile.year)}</span>
            <a
              className="meIdentLink"
              href={`https://bgm.tv/subject/${tile.bgmId}`}
              target="_blank"
              rel="noreferrer"
            >
              Bangumi 条目
              <MeIcon name="external" size={12} />
            </a>
          </div>
          <h3>{title}</h3>
          <div className="meIdentActions">
            <button
              type="button"
              className={subscription === null ? 'mePrimary' : 'mePlain'}
              onClick={onSubscribe}
            >
              <MeIcon name={subscription === null ? 'plus' : 'tune'} size={15} />
              {subscription === null ? '添加订阅' : '订阅设置'}
            </button>
            <button
              type="button"
              className="mePlain"
              disabled={checking}
              data-spin={checking}
              onClick={onCheck}
            >
              <MeIcon name="sync" size={15} />
              {checking ? '检查中…' : '检查更新'}
            </button>
          </div>
        </div>
      </header>
      {age.phase === 'idle' ? null : (
        <MeAgePanel
          state={age}
          onSearch={onAgeSearch}
          onSelect={onAgeSelect}
          onRetry={onAgeRetry}
          onRematch={onAgeRematch}
          onCancel={onAgeCancel}
        />
      )}
      {subscription === null ? null : (
        <div className="meSummary">
          <MeIcon name="bell" size={15} />
          <span>{subscriptionSummary(subscription)}</span>
          {checked === '' ? null : <small>{checked}</small>}
        </div>
      )}
      {subscription?.lastError == null ? null : (
        <p className="meInlineError">
          <MeIcon name="alert" size={14} />
          {subscription.lastError}
        </p>
      )}
      <div className="meSectionHead" ref={headRef}>
        <h4>
          可用资源
          <small>
            {groups.length} 集 · {total} 个版本
          </small>
        </h4>
        {filtered ? (
          <button type="button" className="meClearFilter" onClick={clearFilters}>
            清除筛选
          </button>
        ) : null}
        {options === null || options.groups.length === 0 ? null : (
          <div className="meSectionTools">
            <select
              className="meSelect"
              value={group}
              aria-label="按字幕组筛选"
              onChange={event => {
                setGroup(event.target.value);
              }}
            >
              <option value="">全部字幕组</option>
              {options.groups.map(item => (
                <option value={item.name} key={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
            {options.resolutions.length === 0 ? null : (
              <select
                className="meSelect"
                value={resolution}
                aria-label="按分辨率筛选"
                onChange={event => {
                  setResolution(event.target.value);
                }}
              >
                <option value="">全部清晰度</option>
                {options.resolutions.map(item => (
                  <option value={item} key={item}>
                    {item}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>
      {loading ? (
        <div className="meResSkeleton" aria-hidden="true">
          {[0, 1, 2, 3].map(index => (
            <span className="meResSkeletonRow" key={index} />
          ))}
        </div>
      ) : error !== null ? (
        <div className="meInlineBlock">
          <p className="meInlineError">
            <MeIcon name="alert" size={14} />
            {error}
          </p>
          <button type="button" className="mePlain" onClick={onReload}>
            <MeIcon name="retry" size={14} />
            重试
          </button>
        </div>
      ) : options === null || options.state === 'not_found' ? (
        <p className="meEmptyNote">AniBT 尚未收录这部番剧，订阅后会持续尝试。</p>
      ) : options.state === 'no_resources' ? (
        <p className="meEmptyNote">AniBT 已收录，暂时还没有可用发布。</p>
      ) : activeGroup === null ? (
        <div className="meInlineBlock">
          <p className="meEmptyNote">当前筛选下没有资源。</p>
          <button type="button" className="mePlain" onClick={clearFilters}>
            清除筛选
          </button>
        </div>
      ) : (
        <>
          <div
            className="mePicker"
            ref={pickerRef}
            role="group"
            aria-label="选择集数"
            onPointerDown={startPickerDrag}
            onClickCapture={suppressPickerClick}
          >
            {groups.map(item => (
              <button
                type="button"
                key={item.key}
                aria-pressed={item.key === activeKey}
                aria-label={episodeLabel(item.episodeNumber, item.episode)}
                onClick={() => {
                  if (item.key !== activeKey) setSelectedKey(item.key);
                }}
              >
                {episodeButtonLabel(item)}
              </button>
            ))}
          </div>
          <div className="meSubhead" ref={subheadRef}>
            <span>
              {episodeLabel(activeGroup.episodeNumber, activeGroup.episode)} · {versions.length}{' '}
              个版本
            </span>
            <button
              type="button"
              className="meSortToggle"
              onClick={() => {
                setSort(current => (current === 'size' ? 'default' : 'size'));
              }}
            >
              {sort === 'size' ? '体积从小到大 ↑' : '默认排序 ⇅'}
            </button>
          </div>
          <div className="meReleaseList" ref={listRef}>
            {versions.map(release => (
              <div className="meVariant" key={release.releaseId}>
                <MeReleaseRow
                  release={release}
                  showEpisode={false}
                  record={recordOfRelease(records, release.releaseId)}
                  busy={
                    busyKeys.has(`add:${release.releaseId}`) ||
                    busyKeys.has(`task:${release.releaseId}`)
                  }
                  error={releaseErrors[release.releaseId]}
                  onCopy={() => {
                    onCopy(release);
                  }}
                  onDownload={() => {
                    onDownload(release);
                  }}
                  onOpenTask={onOpenTask}
                  onRetry={() => {
                    onRetry(release);
                  }}
                />
              </div>
            ))}
          </div>
          <p className="meNote">
            当前可获取 {options.availableCount} 条资源
            {filtered ? `，筛选后 ${total} 条` : ''}
            {options.episodeRange.earliest === null
              ? ''
              : ` · 集数 ${options.episodeRange.earliest}–${options.episodeRange.latest ?? options.episodeRange.earliest}`}
            。AniBT 每个字幕组只保留最近 30 条。
          </p>
          {configured ? null : (
            <p className="meInlineError" data-tone="warn">
              <MeIcon name="alert" size={14} />
              qBittorrent 还没有配置，暂时无法提交下载。
              <button type="button" className="meLinkBtn" onClick={onOpenSettings}>
                去配置
              </button>
            </p>
          )}
        </>
      )}
      <p className="meNote">
        手动下载不受订阅规则限制，可以随时挑任意版本；订阅规则只影响自动追更。
      </p>
    </div>
  );
}
