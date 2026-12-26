/**
 * 资源列表的一行
 *
 * 职责：展示一集的一个版本，并提供复制、下载与任务状态。
 * 边界：动作由上层给，本组件不取 store。
 */
import { Button, CopyButton } from '@noir/ui';
import type { ReactNode } from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';
import { usePlayback } from '../../../../components/me/PlaybackProvider';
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
  onCopyResult,
  onDownload,
  onOpenTask,
  onRetry
}: {
  release: SubscriptionRelease;
  showEpisode: boolean;
  record: DownloadRecord | null;
  busy: boolean;
  error: string | undefined;
  onCopyResult(success: boolean): void;
  onDownload(): void;
  onOpenTask(): void;
  onRetry(): void;
}): ReactNode {
  const { play } = usePlayback();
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
          <CopyButton
            iconOnly
            text={release.magnet}
            label={`复制磁力链接：${release.title}`}
            onResult={onCopyResult}
          />
        )}
        {record === null ? (
          <Button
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
          </Button>
        ) : record.status === 'completed' ? (
          <Button
            type="button"
            className="meAction"
            disabled={busy}
            onClick={() => play(record.releaseId)}
          >
            <MeIcon name="play" size={14} />
            播放
          </Button>
        ) : record.status === 'failed' ? (
          <Button
            type="button"
            className="meAction"
            data-tone="failed"
            disabled={busy}
            title={record.error ?? '重试这个任务'}
            onClick={onRetry}
          >
            <MeIcon name="retry" size={14} />
            重试
          </Button>
        ) : (
          <Button
            type="button"
            className="meAction"
            data-tone={toneOf(record.status)}
            title={record.status === 'downloading' ? '查看下载进度' : recordStatusLabel(record)}
            onClick={onOpenTask}
          >
            {taskText(record)}
          </Button>
        )}
      </div>
      {error === undefined ? null : <p className="meReleaseError">{error}</p>}
    </div>
  );
}
