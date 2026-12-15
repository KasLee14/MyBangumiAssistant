/**
 * 下载任务行
 *
 * 职责：展示一个任务的进度，并提供暂停、继续、重试、定位目录与移出。
 * 边界：动作直接走操作层，行内错误只留在本行。
 */
import { useState, type CSSProperties, type ReactNode } from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';
import { useActions } from '../../../../store';
import type { DownloadRecord } from '../../../../types/protocol';
import { formatPercent, recordStatusLabel } from '../../../../utils/downloadStatus';
import { episodeLabel, sizeLabel, toneOf } from '../../../../utils/meLibrary';
import { Modal } from '../dialog/Modal';

/** 取错误文案 */
const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : '操作失败。';

/** 状态文案 */
function suffixOf(record: DownloadRecord): string {
  return recordStatusLabel(record);
}

/** 一个任务 */
export function MeTaskRow({
  record,
  busy,
  removing
}: {
  record: DownloadRecord;
  busy: boolean;
  removing: boolean;
}): ReactNode {
  const actions = useActions();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleteFiles, setDeleteFiles] = useState(false);
  const tone = toneOf(record.status);
  const percent = formatPercent(record.progress);
  const finished = record.status === 'completed';
  const locked = busy || removing;
  const meta = [
    record.groupName ?? '未知字幕组',
    record.resolution ?? '',
    sizeLabel(record.size)
  ].filter(item => item !== '');

  const run = (task: () => Promise<string | null>): void => {
    setError(null);
    void task()
      .then(message => {
        if (message !== null) setError(message);
      })
      .catch(failure => {
        setError(messageOf(failure));
      });
  };

  /** 打开这一集的保存目录 */
  const reveal = (): void => {
    setError(null);
    void actions
      .revealDownload(record.releaseId)
      .then(view => {
        if (view.message !== null) setError(view.message);
      })
      .catch(failure => {
        setError(messageOf(failure));
      });
  };

  /** 确认后移出；已完成任务由用户决定是否删文件 */
  const remove = async (deleteFiles: boolean): Promise<void> => {
    setError(null);
    try {
      const result = await actions.removeDownload(record.releaseId, deleteFiles);
      setConfirming(false);
      if (result.message !== null) actions.notice(result.message);
    } catch (failure) {
      setConfirming(false);
      setError(messageOf(failure));
    }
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
            title={busy ? '正在暂停' : '暂停下载'}
            aria-label={busy ? '正在暂停' : '暂停下载'}
            disabled={locked}
            data-spin={busy}
            onClick={() => {
              run(async () => (await actions.pauseDownload(record.releaseId)).message);
            }}
          >
            {busy ? <MeIcon name="loader" size={16} /> : <MeIcon name="pause" size={16} />}
          </button>
        ) : record.status === 'paused' ? (
          <button
            type="button"
            className="meIconBtn"
            title={busy ? '正在继续' : '继续下载'}
            aria-label={busy ? '正在继续' : '继续下载'}
            disabled={locked}
            data-spin={busy}
            onClick={() => {
              run(async () => (await actions.resumeDownload(record.releaseId)).message);
            }}
          >
            {busy ? <MeIcon name="loader" size={16} /> : <MeIcon name="play" size={16} />}
          </button>
        ) : record.status === 'failed' ? (
          <button
            type="button"
            className="meSoftBtn"
            disabled={locked}
            data-spin={busy}
            onClick={() => {
              run(async () => {
                const result = await actions.retryDownload(record.releaseId);
                return result.record.status === 'failed'
                  ? (result.record.error ?? '重试失败。')
                  : null;
              });
            }}
          >
            <MeIcon name={busy ? 'loader' : 'retry'} size={14} />
            {busy ? '重试中' : '重试'}
          </button>
        ) : record.status === 'completed' ? (
          <button
            type="button"
            className="meIconBtn"
            title="查看保存目录"
            aria-label="查看保存目录"
            disabled={locked}
            onClick={reveal}
          >
            <MeIcon name="folder" size={16} />
          </button>
        ) : (
          <span className="meWaiting" aria-label="等待 qBittorrent 建立任务">
            <MeIcon name="clock" size={15} />
          </span>
        )}
        <button
          type="button"
          className="meIconBtn"
          data-danger="true"
          title={removing ? '正在移出' : '移出下载'}
          aria-label={removing ? '正在移出' : '移出下载'}
          disabled={locked}
          data-spin={removing}
          onClick={() => {
            setDeleteFiles(!finished);
            setConfirming(true);
          }}
        >
          {removing ? <MeIcon name="loader" size={16} /> : <MeIcon name="trash" size={16} />}
        </button>
      </div>
      {error === null ? null : <p className="meTaskError">{error}</p>}
      {confirming ? (
        <Modal
          title="移出下载"
          onClose={() => {
            if (!removing) setConfirming(false);
          }}
        >
          <p className="dlgHint">
            {finished
              ? `《${record.title}》已经下载完成。移出后会从下载列表移除。`
              : `《${record.title}》还没有下载完成。移出后会从下载列表移除。`}
          </p>
          <label className="meCheck">
            <input
              type="checkbox"
              checked={deleteFiles}
              disabled={removing}
              onChange={event => {
                setDeleteFiles(event.target.checked);
              }}
            />
            <span>同时删除本地文件</span>
          </label>
          <div className="dlgActions dlgActionsEnd">
            <button
              type="button"
              className="dlgBtn dlgBtnGhost"
              disabled={removing}
              onClick={() => {
                setConfirming(false);
              }}
            >
              取消
            </button>
            <button
              type="button"
              className="meDangerBtn"
              disabled={removing}
              onClick={() => {
                void remove(deleteFiles);
              }}
            >
              {removing ? '移出中…' : '删除'}
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
