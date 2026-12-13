/**
 * 下载任务行
 *
 * 职责：展示一个任务的进度，并提供暂停、继续、重试与定位目录。
 * 边界：动作直接走操作层，行内错误只留在本行。
 */
import { useState, type CSSProperties, type ReactNode } from 'react';

import { useActions } from '../../../../store';
import type { DownloadRecord } from '../../../../types/protocol';
import { formatPercent, recordStatusLabel } from '../../utils/downloadStatus';
import { episodeLabel, sizeLabel, toneOf } from '../../utils/meLibrary';
import { MeIcon } from './MeIcons';

/** 取错误文案 */
const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : '操作失败。';

/** 状态文案 */
function suffixOf(record: DownloadRecord): string {
  return recordStatusLabel(record);
}

/** 一个任务 */
export function MeTaskRow({ record, busy }: { record: DownloadRecord; busy: boolean }): ReactNode {
  const actions = useActions();
  const [error, setError] = useState<string | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const tone = toneOf(record.status);
  const percent = formatPercent(record.progress);
  const meta = [
    record.groupName ?? '未知字幕组',
    record.resolution ?? '',
    sizeLabel(record.size)
  ].filter(item => item !== '');
  const run = (task: () => Promise<string | null>): void => {
    setError(null);
    setPath(null);
    void task()
      .then(message => {
        if (message !== null) setError(message);
      })
      .catch(failure => {
        setError(messageOf(failure));
      });
  };
  return (
    <div className="meTask" data-tone={tone}>
      <div className="meTaskMain">
        <span className="meTaskCover">
          {record.image === null ? (
            <span className="meTaskFallback" aria-hidden="true">
              {record.title.slice(0, 1)}
            </span>
          ) : (
            <img src={record.image} alt="" loading="lazy" />
          )}
        </span>
        <span className="meTaskText">
          <b title={record.title}>
            {record.title}
            <em>{episodeLabel(record.episodeNumber, record.episode)}</em>
          </b>
          <small>{meta.join(' · ')}</small>
        </span>
      </div>
      <div className="meMeter">
        <span className="meMeterText">
          <span data-tone={tone}>{suffixOf(record)}</span>
          {record.status === 'downloading' || record.status === 'paused' ? (
            <small>{percent}</small>
          ) : null}
        </span>
        {record.status === 'completed' || record.status === 'failed' ? null : (
          <span className="meBar04" aria-hidden="true">
            <span className="meBarFill" style={{ '--me-progress': percent } as CSSProperties} />
          </span>
        )}
        {record.error === null ? null : <small className="meMeterNote">{record.error}</small>}
      </div>
      <div className="meOps">
        {record.status === 'downloading' ? (
          <button
            type="button"
            className="meIconBtn"
            title="暂停下载"
            aria-label="暂停下载"
            disabled={busy}
            onClick={() => {
              run(async () => (await actions.pauseDownload(record.releaseId)).message);
            }}
          >
            <MeIcon name="pause" size={16} />
          </button>
        ) : record.status === 'paused' ? (
          <button
            type="button"
            className="meIconBtn"
            title="继续下载"
            aria-label="继续下载"
            disabled={busy}
            onClick={() => {
              run(async () => (await actions.resumeDownload(record.releaseId)).message);
            }}
          >
            <MeIcon name="play" size={16} />
          </button>
        ) : record.status === 'failed' ? (
          <button
            type="button"
            className="meSoftBtn"
            disabled={busy}
            onClick={() => {
              run(async () => {
                const result = await actions.retryDownload(record.releaseId);
                return result.record.status === 'failed'
                  ? (result.record.error ?? '重试失败。')
                  : null;
              });
            }}
          >
            <MeIcon name="retry" size={14} />
            重试
          </button>
        ) : record.status === 'completed' ? (
          <button
            type="button"
            className="meIconBtn"
            title="查看保存目录"
            aria-label="查看保存目录"
            disabled={busy}
            onClick={() => {
              setError(null);
              void actions
                .revealDownload(record.releaseId)
                .then(view => {
                  setPath(view.path);
                  if (view.message !== null) setError(view.message);
                })
                .catch(failure => {
                  setError(messageOf(failure));
                });
            }}
          >
            <MeIcon name="folder" size={16} />
          </button>
        ) : (
          <span className="meWaiting" aria-label="等待 qBittorrent 建立任务">
            <MeIcon name="clock" size={15} />
          </span>
        )}
      </div>
      {path === null ? null : <p className="meTaskPath">{path}</p>}
      {error === null ? null : <p className="meTaskError">{error}</p>}
    </div>
  );
}
