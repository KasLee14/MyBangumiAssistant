/**
 * 资源列表的一行
 *
 * 职责：展示一集的一个版本，并提供复制、下载与任务状态。
 * 边界：动作由上层给，本组件不取 store。
 */
import type { ReactNode } from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';
import type { DownloadRecord, SubscriptionRelease } from '../../../../types/protocol';
import { formatPercent, recordStatusLabel } from '../../../../utils/downloadStatus';
import { episodeLabel, sizeLabel, subtitleLabel, toneOf } from '../../../../utils/meLibrary';

/** 任务状态按钮文案 */
function taskText(record: DownloadRecord): string {
  if (record.status === 'downloading') return formatPercent(record.progress);
  return recordStatusLabel(record);
}

/** 一条资源 */
export function MeReleaseRow({
  release,
  showEpisode,
  record,
  busy,
  error,
  onCopy,
  onDownload,
  onOpenTask,
  onRetry
}: {
  release: SubscriptionRelease;
  showEpisode: boolean;
  record: DownloadRecord | null;
  busy: boolean;
  error: string | undefined;
  onCopy(): void;
  onDownload(): void;
  onOpenTask(): void;
  onRetry(): void;
}): ReactNode {
  const meta = [subtitleLabel(release.subtitle), sizeLabel(release.size)]
    .filter(item => item !== '' && item !== '不限字幕')
    .join(' · ');
  return (
    <div className="meReleaseWrap">
      <div className="meRelease">
        <span className="meEp">
          {showEpisode ? (release.episodeNumber ?? release.episode ?? '—') : ''}
        </span>
        <div className="meReleaseText">
          <b title={release.title}>
            {release.groupName ?? '未知字幕组'}
            {release.resolution === null ? null : <em>{release.resolution}</em>}
          </b>
          <small>{meta === '' ? episodeLabel(release.episodeNumber, release.episode) : meta}</small>
        </div>
        {release.magnet === null ? null : (
          <button
            type="button"
            className="meCopy"
            title="复制磁力链接"
            aria-label={`复制磁力链接：${release.title}`}
            onClick={onCopy}
          >
            <MeIcon name="link" size={15} />
          </button>
        )}
        {record === null ? (
          <button
            type="button"
            className="meAction"
            disabled={busy}
            title={`下载${episodeLabel(release.episodeNumber, release.episode)}`}
            onClick={onDownload}
          >
            {busy ? (
              '添加中…'
            ) : (
              <>
                <MeIcon name="download" size={14} />
                下载
              </>
            )}
          </button>
        ) : record.status === 'failed' ? (
          <button
            type="button"
            className="meAction"
            data-tone="failed"
            disabled={busy}
            title={record.error ?? '重试这个任务'}
            onClick={onRetry}
          >
            <MeIcon name="retry" size={14} />
            重试
          </button>
        ) : (
          <button
            type="button"
            className="meAction"
            data-tone={toneOf(record.status)}
            title={record.status === 'downloading' ? '查看下载进度' : recordStatusLabel(record)}
            onClick={onOpenTask}
          >
            {taskText(record)}
          </button>
        )}
      </div>
      {error === undefined ? null : <p className="meReleaseError">{error}</p>}
    </div>
  );
}
