/**
 * 资源卡模板
 *
 * 职责：展示一部作品的资源版本、任务状态与真实动作入口。
 * 边界：只消费入参与回调，不取数、不判空、不提交任务。
 */
import { useState, type ReactNode } from 'react';

import { MeIcon } from '../../../icons/MeIcons';
import type { ReleaseRowItem, ReleaseRowsTemplateProps, ReleaseTaskView } from './types';

/** 默认收起时显示的版本数 */
const DEFAULT_VISIBLE = 2;

/** 一条资源的操作按钮 */
function RowAction({
  item,
  task,
  disabled,
  onLocalPlay,
  onDownload,
  onPause,
  onResume,
  onRetry
}: {
  item: ReleaseRowItem;
  task: ReleaseTaskView | undefined;
  disabled: boolean;
  onLocalPlay?: ((id: string) => void) | undefined;
  onDownload?: ((item: ReleaseRowItem) => void) | undefined;
  onPause?: ((id: string) => void) | undefined;
  onResume?: ((id: string) => void) | undefined;
  onRetry?: ((id: string) => void) | undefined;
}): ReactNode {
  if (task === undefined) {
    return (
      <button
        type="button"
        className="vRelAction"
        disabled={disabled}
        onClick={() => {
          onDownload?.(item);
        }}
      >
        <MeIcon name="download" size={15} />
        下载
      </button>
    );
  }
  if (task.state === 'completed' && onLocalPlay) {
    return (
      <button
        type="button"
        className="vRelAction"
        disabled={disabled}
        onClick={() => onLocalPlay(item.id)}
      >
        <MeIcon name="play" size={15} />
        播放
      </button>
    );
  }
  if (task.state === 'failed') {
    return (
      <button
        type="button"
        className="vRelAction"
        data-tone="failed"
        disabled={disabled}
        onClick={() => {
          onRetry?.(item.id);
        }}
      >
        <MeIcon name="retry" size={15} />
        重试
      </button>
    );
  }
  if (task.state === 'downloading') {
    return (
      <button
        type="button"
        className="vRelAction"
        disabled={disabled}
        onClick={() => {
          onPause?.(item.id);
        }}
      >
        <MeIcon name="pause" size={15} />
        暂停
      </button>
    );
  }
  if (task.state === 'paused') {
    return (
      <button
        type="button"
        className="vRelAction"
        disabled={disabled}
        onClick={() => {
          onResume?.(item.id);
        }}
      >
        <MeIcon name="play" size={15} />
        继续
      </button>
    );
  }
  return (
    <span className="vRelState" data-state={task.state}>
      <MeIcon name={task.state === 'completed' ? 'check' : 'clock'} size={15} />
      {task.state === 'completed' ? '已完成' : '已提交'}
    </span>
  );
}

/** 一条资源行 */
function ReleaseRow({
  item,
  task,
  error,
  showEpisode,
  disabled,
  onCopy,
  onLocalPlay,
  onDownload,
  onPause,
  onResume,
  onRetry
}: {
  item: ReleaseRowItem;
  task: ReleaseTaskView | undefined;
  error: string | null;
  showEpisode: boolean;
  disabled: boolean;
  onCopy?: ((item: ReleaseRowItem) => void) | undefined;
  onLocalPlay?: ((id: string) => void) | undefined;
  onDownload?: ((item: ReleaseRowItem) => void) | undefined;
  onPause?: ((id: string) => void) | undefined;
  onResume?: ((id: string) => void) | undefined;
  onRetry?: ((id: string) => void) | undefined;
}): ReactNode {
  const meta = [item.format, item.size, item.time].filter(
    (value): value is string => value !== null && value !== ''
  );
  return (
    <li className="vRelRow" title={item.title}>
      <div className="vRelMain">
        <div className="vRelTop">
          {showEpisode && item.episode !== null ? (
            <small className="vRelEp">{item.episode}</small>
          ) : null}
          <b className="vRelGroup">{item.groupName === '' ? '未知字幕组' : item.groupName}</b>
          {item.resolution === null ? null : <small className="vRelTag">{item.resolution}</small>}
          {item.language === null ? null : <small className="vRelTag">{item.language}</small>}
        </div>
        {meta.length === 0 ? null : <span className="vRelMeta">{meta.join(' · ')}</span>}
        {task === undefined ? null : (
          <em className="vRelTask" data-state={task.state}>
            {task.label}
          </em>
        )}
        {error === null ? null : <p className="vRelError">{error}</p>}
      </div>
      {item.magnet === null ? null : (
        <button
          type="button"
          className="vRelIcon"
          title="复制磁力链接"
          aria-label={`复制磁力链接：${item.title}`}
          onClick={() => {
            onCopy?.(item);
          }}
        >
          <MeIcon name="link" size={16} />
        </button>
      )}
      <RowAction
        item={item}
        task={task}
        disabled={disabled}
        onLocalPlay={onLocalPlay}
        onDownload={onDownload}
        onPause={onPause}
        onResume={onResume}
        onRetry={onRetry}
      />
    </li>
  );
}

/** 资源卡模板 */
export function ReleaseRowsTemplate({
  title,
  episode,
  items,
  totalVersions,
  initialVisible = DEFAULT_VISIBLE,
  tasks = {},
  rowErrors = {},
  busyIds,
  subscribed = false,
  subscribing = false,
  message = null,
  onPlay,
  onSubscribe,
  onCopy,
  onLocalPlay,
  onDownload,
  onPause,
  onResume,
  onRetry
}: ReleaseRowsTemplateProps): ReactNode {
  const [expanded, setExpanded] = useState(false);
  const showEpisodeEach = items.some(item => item.episode !== null && item.episode !== episode);
  const hiddenCount = items.filter(
    (item, index) => index >= initialVisible && tasks[item.id] === undefined
  ).length;
  const showToggle = hiddenCount > 0 || expanded;
  return (
    <section className="vRelCard" aria-label={`${title} 的资源`}>
      <header className="vRelHead">
        <div className="vRelHeadText">
          <b>{title}</b>
          {episode === null ? null : <span>{episode}</span>}
        </div>
        <div className="vRelHeadActions">
          <button
            type="button"
            className="vRelGhost"
            disabled={onPlay === undefined}
            onClick={() => {
              onPlay?.();
            }}
          >
            <MeIcon name="play" size={15} />
            在线播放
          </button>
          <button
            type="button"
            className="vRelGhost"
            disabled={subscribing || onSubscribe === undefined}
            onClick={() => {
              onSubscribe?.();
            }}
          >
            <MeIcon name={subscribed ? 'check' : 'plus'} size={15} />
            {subscribing ? '处理中…' : subscribed ? '已订阅' : '订阅'}
          </button>
        </div>
      </header>
      {message === null ? null : (
        <p className="vRelNote" role="status">
          {message}
        </p>
      )}
      {items.length === 0 ? (
        <p className="vRelEmpty">暂时没有可展示的资源。</p>
      ) : (
        <ul className="vRelRows">
          {items.map((item, index) => {
            const task = tasks[item.id];
            if (!expanded && index >= initialVisible && task === undefined) return null;
            return (
              <ReleaseRow
                key={item.id}
                item={item}
                task={task}
                error={rowErrors[item.id] ?? task?.error ?? null}
                showEpisode={showEpisodeEach}
                disabled={busyIds?.has(item.id) === true}
                onCopy={onCopy}
                onLocalPlay={onLocalPlay}
                onDownload={onDownload}
                onPause={onPause}
                onResume={onResume}
                onRetry={onRetry}
              />
            );
          })}
        </ul>
      )}
      <footer className="vRelFoot">
        <span className="vRelCount">{`AniBT · ${totalVersions} 个版本`}</span>
        {showToggle ? (
          <button
            type="button"
            className="vRelToggle"
            aria-expanded={expanded}
            onClick={() => {
              setExpanded(current => !current);
            }}
          >
            {expanded ? '收起其他版本' : '查看其他版本'}
            <MeIcon name="right" size={14} />
          </button>
        ) : null}
      </footer>
    </section>
  );
}
