/**
 * 番剧资源详情
 *
 * 职责：展示番剧信息、订阅摘要、资源筛选与同集版本折叠。
 * 边界：数据与动作都由容器给，只留筛选与展开这类局部状态。
 */
import { useMemo, useState, type ReactNode } from 'react';

import type {
  DownloadRecord,
  ResourceListView,
  SubscriptionItem,
  SubscriptionRelease
} from '../../../../types/protocol';
import {
  filterReleases,
  groupByEpisode,
  matchesSubscription,
  recordOfRelease,
  subscriptionSummary,
  titleOf,
  yearLabel,
  type MeTile
} from '../../utils/meLibrary';
import { relativeTimeLabel } from '../../utils/relativeTime';
import { MeIcon } from './MeIcons';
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
  onReload,
  onCheck,
  onSubscribe,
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
  onReload(): void;
  onCheck(): void;
  onSubscribe(): void;
  onDownload(release: SubscriptionRelease): void;
  onCopy(release: SubscriptionRelease): void;
  onOpenTask(): void;
  onRetry(release: SubscriptionRelease): void;
  onOpenSettings(): void;
}): ReactNode {
  const [group, setGroup] = useState('');
  const [resolution, setResolution] = useState('');
  const [expanded, setExpanded] = useState<Record<string, true>>({});
  const title = titleOf(tile);
  const subscription = tile.subscription;
  const options = resources;
  const groups = useMemo(
    () =>
      groupByEpisode(filterReleases(options?.releases ?? [], { group, resolution }), release =>
        scoreOf(release, subscription, records)
      ),
    [group, options, records, resolution, subscription]
  );
  const total = filterReleases(options?.releases ?? [], { group, resolution }).length;
  const filtered = group !== '' || resolution !== '';
  const checked =
    subscription?.lastCheckedAt == null
      ? ''
      : `上次检查 ${relativeTimeLabel(new Date(subscription.lastCheckedAt).toISOString(), Date.now())}`;
  const toggle = (key: string): void => {
    setExpanded(current => {
      if (current[key] === true) {
        const next = { ...current };
        delete next[key];
        return next;
      }
      return { ...current, [key]: true };
    });
  };
  return (
    <div className="meDetail">
      <div className="meIdent">
        <span className="meIdentCover">
          {tile.image === null ? (
            <span className="meIdentFallback" aria-hidden="true">
              {title.slice(0, 1)}
            </span>
          ) : (
            <img src={tile.image} alt="" loading="lazy" />
          )}
        </span>
        <div className="meIdentText">
          <h3>{title}</h3>
          <p>
            {tile.name !== '' && tile.name !== title ? `${tile.name} · ` : ''}
            {yearLabel(tile.year) === '' ? '年份未知' : yearLabel(tile.year)}
          </p>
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
            <a
              className="meLinkBtn"
              href={`https://bgm.tv/subject/${tile.bgmId}`}
              target="_blank"
              rel="noreferrer"
            >
              Bangumi 条目
            </a>
          </div>
        </div>
      </div>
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
      <div className="meSectionHead">
        <h4>可用资源</h4>
        <div className="meSectionTools">
          {options === null || options.groups.length === 0 ? null : (
            <>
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
            </>
          )}
        </div>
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
      ) : groups.length === 0 ? (
        <div className="meInlineBlock">
          <p className="meEmptyNote">当前筛选下没有资源。</p>
          <button
            type="button"
            className="mePlain"
            onClick={() => {
              setGroup('');
              setResolution('');
            }}
          >
            清除筛选
          </button>
        </div>
      ) : (
        <>
          <div className="meReleaseList">
            {groups.map(item => (
              <div className="meVariant" key={item.key}>
                <MeReleaseRow
                  release={item.preferred}
                  showEpisode
                  record={recordOfRelease(records, item.preferred.releaseId)}
                  busy={
                    busyKeys.has(`add:${item.preferred.releaseId}`) ||
                    busyKeys.has(`task:${item.preferred.releaseId}`)
                  }
                  error={releaseErrors[item.preferred.releaseId]}
                  onCopy={() => {
                    onCopy(item.preferred);
                  }}
                  onDownload={() => {
                    onDownload(item.preferred);
                  }}
                  onOpenTask={onOpenTask}
                  onRetry={() => {
                    onRetry(item.preferred);
                  }}
                />
                {item.others.length === 0 ? null : (
                  <>
                    <button
                      type="button"
                      className="meExpand"
                      aria-expanded={expanded[item.key] === true}
                      onClick={() => {
                        toggle(item.key);
                      }}
                    >
                      {expanded[item.key] === true
                        ? '收起其他版本'
                        : `另有 ${item.others.length} 个版本`}
                      <MeIcon name="right" size={12} />
                    </button>
                    <div className="meExtra" data-open={expanded[item.key] === true}>
                      <div>
                        {item.others.map(release => (
                          <MeReleaseRow
                            key={release.releaseId}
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
                        ))}
                      </div>
                    </div>
                  </>
                )}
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
