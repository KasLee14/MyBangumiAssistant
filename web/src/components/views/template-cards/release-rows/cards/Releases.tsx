/**
 * AniBT 资源卡
 *
 * 职责：把资源结果映射成卡片参数，并接通下载、任务、订阅与 AGE 真实动作。
 * 边界：字段降级与布局在模板；本组件只读 store 并调用操作层。
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { ReleasesResult, ToolResultOf } from '@bgm/contract';

import { useActions, useAppSelector } from '../../../../../store';
import type { DownloadRecord } from '../../../../../types/protocol';
import { createAgeOpener } from '../../../../../utils/age/ageOpener';
import { createAgeController, type AgeController } from '../../../../../utils/age/ageResolve';
import { formatPercent, recordStatusLabel } from '../../../../../utils/downloadStatus';
import { sizeLabel, subtitleLabel } from '../../../../../utils/meLibrary';
import { relativeTimeLabel } from '../../../../../utils/relativeTime';
import { MeAgePanel } from '../../../../me/MeAgePanel';
import { usePlayback } from '../../../../me/PlaybackProvider';
import { releaseLanguageText } from '../../../format';
import { ReleaseRowsTemplate } from '../ReleaseRowsTemplate';
import type { ReleaseRowItem, ReleaseTaskView } from '../types';

/** 取错误文案 */
const messageOf = (error: unknown): string =>
  error instanceof Error && error.message !== '' ? error.message : '操作失败。';

/** 时间文案：把相对时间补成「前」 */
function timeText(at: number | null): string | null {
  if (at === null) return null;
  const label = relativeTimeLabel(new Date(at).toISOString(), Date.now());
  if (label === '') return null;
  if (label === '刚刚') return label;
  const match = /^(\d+)(分钟|小时|天|个月|年)$/u.exec(label);
  return match === null ? `${label}前` : `${match[1]} ${match[2]}前`;
}

/** 集数文案 */
function episodeText(episodeNumber: number | null, episode: string | null): string | null {
  if (episodeNumber !== null) return `第 ${episodeNumber} 集`;
  if (episode !== null && episode !== '') return `第 ${episode} 集`;
  return null;
}

/** 资源载荷 → 卡片行：偏好优先，其次发布时间倒序 */
export function releaseRowsOf(data: ReleasesResult): ReleaseRowItem[] {
  return [...data.releases]
    .sort((left, right) => {
      const preferred = Number(right.preferred === true) - Number(left.preferred === true);
      if (preferred !== 0) return preferred;
      return (right.publishedAt ?? 0) - (left.publishedAt ?? 0);
    })
    .map(release => ({
      id: release.releaseId,
      title: release.title,
      groupName: release.groupName ?? '',
      resolution: release.resolution,
      language: release.language ?? releaseLanguageText(release.title),
      format: release.format ?? null,
      size: sizeLabel(release.size) === '' ? null : sizeLabel(release.size),
      time: timeText(release.publishedAt),
      episode: episodeText(release.episodeNumber, release.episode),
      magnet: release.magnet,
      preferred: release.preferred === true
    }));
}

/** 任务状态投影 */
function taskOf(record: DownloadRecord): ReleaseTaskView {
  const percent = formatPercent(record.progress);
  let label = recordStatusLabel(record);
  if (record.status === 'downloading') label = `下载中 · ${percent}`;
  else if (record.status === 'paused') label = `已暂停 · ${percent}`;
  else if (record.status === 'failed') {
    label = record.failureStage === 'task' ? '下载出错' : '添加失败';
  }
  return {
    state: record.status,
    progress: record.progress,
    label,
    error: record.status === 'failed' ? record.error : null
  };
}

/** 卡片说明：区分未收录、无发布、筛选无匹配与偏好无命中 */
function messageOfData(data: ReleasesResult): string | null {
  if (data.state === 'not_found') return 'AniBT 尚未收录这部作品。';
  if (data.state === 'no_resources') return 'AniBT 已收录，暂时还没有可用发布。';
  if (data.state === 'no_match') {
    const range =
      data.episodeRange.earliest === null
        ? ''
        : `当前有第 ${data.episodeRange.earliest}–${data.episodeRange.latest ?? data.episodeRange.earliest} 集。`;
    return `${data.episode === null ? '当前条件' : `第 ${data.episode} 集`}没有可用资源。${range}`;
  }
  if (data.matchedCount === 0 && data.releases.length > 0) {
    const preferred = data.preferred;
    const wanted = [
      preferred.groupName,
      preferred.resolution,
      preferred.language,
      preferred.subtitle === null ? null : subtitleLabel(preferred.subtitle)
    ].filter((value): value is string => value !== null && value !== '');
    if (wanted.length > 0)
      return `没有完全符合「${wanted.join(' · ')}」的版本，以下为全部可用版本。`;
  }
  return null;
}

/** 判断载荷是否为当前 AniBT 形状 */
function isCurrent(data: ToolResultOf<'releases'>): data is ReleasesResult & { kind: 'releases' } {
  const candidate = data as Partial<ReleasesResult> & { releases?: unknown };
  return (
    typeof candidate.bgmId === 'number' &&
    typeof candidate.versionCount === 'number' &&
    Array.isArray(candidate.releases) &&
    candidate.releases.every(
      release =>
        typeof release === 'object' &&
        release !== null &&
        typeof (release as { releaseId?: unknown }).releaseId === 'string'
    )
  );
}

/** 当前格式的资源卡 */
function CurrentReleases({ data }: { data: ReleasesResult }): ReactNode {
  const { play } = usePlayback();
  const actions = useActions();
  const subscriptions = useAppSelector(state => state.me.subscriptions);
  const downloads = useAppSelector(state => state.me.downloads);
  const busy = useAppSelector(state => state.me.busy);
  const [subscribing, setSubscribing] = useState(false);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const ageRef = useRef<AgeController | null>(null);
  ageRef.current ??= createAgeController({
    request: (request, signal) => actions.resolveAge(request, signal),
    opener: createAgeOpener()
  });
  const ageController = ageRef.current;
  const age = useSyncExternalStore(
    ageController.subscribe,
    ageController.getState,
    ageController.getState
  );

  useEffect(() => {
    if (subscriptions === null) void actions.loadSubscriptions();
    if (downloads === null) void actions.loadDownloads(true);
  }, [actions, downloads, subscriptions]);

  useEffect(() => {
    ageController.invalidate();
  }, [ageController, data.bgmId]);

  useEffect(
    () => () => {
      ageController.dispose();
    },
    [ageController]
  );

  const rows = useMemo(() => releaseRowsOf(data), [data]);
  const records = useMemo(() => downloads?.records ?? [], [downloads]);
  const tasks = useMemo(() => {
    const map: Record<string, ReleaseTaskView> = {};
    for (const record of records) {
      if (data.releases.some(release => release.releaseId === record.releaseId)) {
        map[record.releaseId] = taskOf(record);
      }
    }
    return map;
  }, [data.releases, records]);
  const busyIds = useMemo(() => {
    const set = new Set<string>();
    for (const row of rows) {
      if (
        busy[`add:${row.id}`] === true ||
        busy[`task:${row.id}`] === true ||
        busy[`remove:${row.id}`] === true
      ) {
        set.add(row.id);
      }
    }
    return set;
  }, [busy, rows]);
  const subscribed = subscriptions?.some(item => item.bgmId === data.bgmId) === true;

  const clearError = (id: string): void => {
    setRowErrors(current => {
      if (current[id] === undefined) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  };

  const fail = (id: string, error: unknown): void => {
    setRowErrors(current => ({ ...current, [id]: messageOf(error) }));
  };

  const download = (item: ReleaseRowItem): void => {
    clearError(item.id);
    void actions
      .downloadRelease(data.bgmId, item.id, { title: data.title, image: data.image })
      .then(result => {
        if (result.record.status === 'failed') {
          setRowErrors(current => ({
            ...current,
            [item.id]: result.record.error ?? '添加下载失败。'
          }));
        }
      })
      .catch((error: unknown) => {
        fail(item.id, error);
      });
  };

  const pause = (id: string): void => {
    clearError(id);
    void actions
      .pauseDownload(id)
      .then(result => {
        if (result.message !== null) fail(id, result.message);
      })
      .catch((error: unknown) => {
        fail(id, error);
      });
  };

  const resume = (id: string): void => {
    clearError(id);
    void actions
      .resumeDownload(id)
      .then(result => {
        if (result.message !== null) fail(id, result.message);
      })
      .catch((error: unknown) => {
        fail(id, error);
      });
  };

  const retry = (id: string): void => {
    clearError(id);
    void actions
      .retryDownload(id)
      .then(result => {
        if (result.record.status === 'failed') {
          setRowErrors(current => ({
            ...current,
            [id]: result.record.error ?? '重试失败。'
          }));
        }
      })
      .catch((error: unknown) => {
        fail(id, error);
      });
  };

  const copy = (item: ReleaseRowItem): void => {
    if (item.magnet === null) return;
    try {
      void navigator.clipboard.writeText(item.magnet).then(
        () => {
          actions.notice('磁力链接已复制。');
        },
        () => {
          actions.notice('复制失败，请手动选择链接。');
        }
      );
    } catch {
      actions.notice('复制失败，请手动选择链接。');
    }
  };

  const subscribe = (): void => {
    if (subscribing) return;
    if (subscribed) {
      actions.notice('已订阅，可在「我的 Bangumi」调整规则。');
      actions.openMe();
      return;
    }
    setSubscribing(true);
    void actions
      .addSubscription({
        bgmId: data.bgmId,
        ...(data.name === '' ? {} : { name: data.name }),
        ...(data.nameCn === '' ? {} : { nameCn: data.nameCn }),
        image: data.image
      })
      .then(() => {
        actions.notice('已订阅资源 · 未开启自动下载。');
      })
      .catch((error: unknown) => {
        actions.notice(messageOf(error));
      })
      .finally(() => {
        setSubscribing(false);
      });
  };

  return (
    <>
      <ReleaseRowsTemplate
        title={data.title}
        episode={data.episode === null ? null : `第 ${data.episode} 集`}
        items={rows}
        totalVersions={data.versionCount}
        tasks={tasks}
        rowErrors={rowErrors}
        busyIds={busyIds}
        subscribed={subscribed}
        subscribing={subscribing}
        message={messageOfData(data)}
        onPlay={() => {
          ageController.startAuto({
            bgmId: data.bgmId,
            nameCn: data.nameCn,
            name: data.name,
            year: data.year
          });
        }}
        onSubscribe={subscribe}
        onCopy={copy}
        onLocalPlay={play}
        onDownload={download}
        onPause={pause}
        onResume={resume}
        onRetry={retry}
      />
      {age.phase === 'idle' ? null : (
        <MeAgePanel
          state={age}
          onSearch={keyword => {
            ageController.search(keyword);
          }}
          onSelect={ageId => {
            ageController.select(ageId);
          }}
          onRetry={() => {
            ageController.retry();
          }}
          onRematch={() => {
            ageController.rematch();
          }}
          onCancel={() => {
            ageController.cancel();
          }}
        />
      )}
    </>
  );
}

/** AniBT 资源卡：旧载荷只提示重查，不发请求 */
export function Releases({ data }: { data: ToolResultOf<'releases'> }): ReactNode {
  if (!isCurrent(data)) {
    return (
      <ReleaseRowsTemplate
        title="旧版资源结果"
        episode={null}
        items={[]}
        totalVersions={0}
        message="这条资源结果来自旧版本，请重新查询一次。"
      />
    );
  }
  return <CurrentReleases data={data} />;
}
