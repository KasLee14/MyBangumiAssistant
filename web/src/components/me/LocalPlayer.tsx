/**
 * 本地视频播放器
 *
 * 职责：播放同番已完成任务，提供选集、倍速与续播。
 * 边界：浏览器负责解码，播放进度仅保存在本机。
 */
import { Select } from '@noir/ui';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

import type {
  DownloadRecord,
  DownloadVideo,
  LibrarySeries,
  LibraryVideo
} from '../../types/protocol';
import { downloadVideos, libraryUrl, videoUrl } from '../../utils/api';
import { episodeLabel } from '../../utils/meLibrary';
import { webCaptions } from '../../utils/subtitles';
import { MeIcon } from '../icons/MeIcons';

import './LocalPlayer.css';

/** 生成同番的已完成任务列表 */
export function episodesOf(records: readonly DownloadRecord[], bgmId: number): DownloadRecord[] {
  return records
    .filter(item => item.status === 'completed' && item.bgmId === bgmId)
    .sort(
      (a, b) =>
        (a.episodeNumber ?? Infinity) - (b.episodeNumber ?? Infinity) ||
        a.releaseTitle.localeCompare(b.releaseTitle, 'zh-CN', { numeric: true })
    );
}

/** 管理模态窗口与选集 */
export function LocalPlayer(
  props: (
    | {
        record: DownloadRecord;
        records: readonly DownloadRecord[];
      }
    | {
        series: LibrarySeries;
        fileId: string;
      }
  ) & {
    onPick(id: string): void;
    onClose(): void;
  }
): ReactNode {
  const { onPick, onClose } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [rate, setRate] = useState(1);
  const title = 'series' in props ? props.series.title : props.record.title;
  const id = 'series' in props ? props.fileId : props.record.releaseId;
  const episodes =
    'series' in props
      ? props.series.videos.map(file => ({
          id: file.id,
          label: file.label,
          detail: file.name.split(/[\\/]/u).pop(),
          source: file
        }))
      : episodesOf(props.records, props.record.bgmId).map(item => ({
          id: item.releaseId,
          label: episodeLabel(item.episodeNumber, item.episode),
          detail: [item.groupName ?? item.releaseTitle, item.resolution].join(' '),
          source: item.releaseId
        }));
  const index = episodes.findIndex(item => item.id === id);
  const current = episodes[index];
  const previous = episodes[index - 1];
  const next = episodes[index + 1];

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  if (!current) return null;
  return (
    <dialog className="localPlayer" ref={dialog} onCancel={onClose} aria-label="本地播放">
      <header>
        <MeIcon name="play" size={18} />
        <strong title={title}>{title}</strong>
        {episodes.length > 1 ? (
          <Select
            aria-label="选择已下载的集数"
            value={id}
            onChange={event => onPick(event.target.value)}
            options={episodes.map(item => ({
              value: item.id,
              label: item.label + ' · ' + item.detail
            }))}
          />
        ) : (
          <span>{current.label}</span>
        )}
        <button type="button" aria-label="关闭播放器" title="关闭播放器 (Esc)" onClick={onClose}>
          <MeIcon name="close" size={18} />
        </button>
      </header>
      <PlayerSource
        key={id}
        source={current.source}
        rate={rate}
        previous={previous ? () => onPick(previous.id) : undefined}
        next={next ? () => onPick(next.id) : undefined}
        onRate={setRate}
      />
    </dialog>
  );
}

/** 切换任务时取消旧请求并重置文件选择 */
function PlayerSource({
  source,
  rate,
  previous,
  next,
  onRate
}: {
  source: string | LibraryVideo;
  rate: number;
  previous: (() => void) | undefined;
  next: (() => void) | undefined;
  onRate(value: number): void;
}): ReactNode {
  const [files, setFiles] = useState<DownloadVideo[]>([]);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState('');
  const [subtitle, setSubtitle] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const file = typeof source === 'string' ? files[index] : source;
  const selectFile = (value: number): void => {
    setSubtitle(null);
    setIndex(value);
  };
  const back = index > 0 ? () => selectFile(index - 1) : previous;
  const forward = index + 1 < files.length ? () => selectFile(index + 1) : next;
  useEffect(() => {
    if (typeof source !== 'string') return;
    const request = new AbortController();
    void downloadVideos(source, request.signal)
      .then(items => {
        if (!request.signal.aborted) setFiles(items);
      })
      .catch((failure: unknown) => {
        if (!request.signal.aborted)
          setError(failure instanceof Error ? failure.message : '无法读取本地视频。');
      });
    return () => request.abort();
  }, [source]);

  return (
    <>
      <div className="localScreen">
        {file ? (
          <PlayerVideo
            key={file.id}
            url={typeof source === 'string' ? videoUrl(source, file.id) : libraryUrl(source.id)}
            progressKey={typeof source === 'string' ? source + '.' + file.id : source.progressKey}
            file={file}
            rate={rate}
            subtitle={subtitle}
          />
        ) : (
          <p role="status">{error || '正在读取本地视频…'}</p>
        )}
      </div>
      <footer>
        {back || forward ? (
          <>
            <button
              type="button"
              title="上一集"
              aria-label="上一集"
              disabled={!back}
              onClick={back}
            >
              <MeIcon name="left" size={17} />
            </button>
            <button
              type="button"
              title="下一集"
              aria-label="下一集"
              disabled={!forward}
              onClick={forward}
            >
              <MeIcon name="right" size={17} />
            </button>
          </>
        ) : null}
        {files.length > 1 ? (
          <Select
            aria-label="选择合集文件"
            value={index}
            onChange={event => selectFile(Number(event.target.value))}
            options={files.map((item, i) => ({ value: String(i), label: item.name }))}
          />
        ) : (
          <span title={file?.name}>{file?.name ?? '本地播放'}</span>
        )}
        <input
          ref={input}
          type="file"
          accept=".srt,.vtt,.ass"
          hidden
          onChange={event => {
            setSubtitle(event.target.files?.[0] ?? null);
            event.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={!file}
          title={subtitle?.name ?? '加载本地 SRT、VTT 或 ASS 字幕'}
          onClick={() => input.current?.click()}
        >
          字幕
        </button>
        <small>空格 暂停 · ← → 10 秒 · F 全屏</small>
        <Select
          aria-label="播放速度"
          value={rate}
          onChange={event => onRate(Number(event.target.value))}
          options={[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(speed => ({
            value: String(speed),
            label: speed + '×'
          }))}
        />
      </footer>
    </>
  );
}

/** 处理画面焦点内的快捷键 */
function handleVideoKey(event: KeyboardEvent<HTMLVideoElement>): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const video = event.currentTarget;
  switch (event.key.toLowerCase()) {
    case ' ':
      if (video.paused) void video.play().catch(() => undefined);
      else video.pause();
      break;
    case 'arrowleft':
    case 'arrowright':
      if (Number.isFinite(video.duration))
        video.currentTime = Math.max(
          0,
          Math.min(video.duration, video.currentTime + (event.key === 'ArrowLeft' ? -10 : 10))
        );
      break;
    case 'f':
      void (
        document.fullscreenElement ? document.exitFullscreen() : video.requestFullscreen()
      ).catch(() => undefined);
      break;
    default:
      return;
  }
  event.preventDefault();
  event.stopPropagation();
}

/** 按文件保存播放进度并在关闭时释放媒体连接 */
function PlayerVideo({
  url,
  progressKey,
  file,
  subtitle,
  rate
}: {
  subtitle: File | null;
  url: string;
  progressKey: string;
  file: DownloadVideo;
  rate: number;
}): ReactNode {
  const ref = useRef<HTMLVideoElement>(null);
  const [captions, setCaptions] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    if (!subtitle) return;
    let closed = false;
    let url: string | undefined;
    const read = async (): Promise<void> => {
      try {
        if (subtitle.size > 8 * 1024 * 1024) throw new Error('文件过大');
        const text = webCaptions(await subtitle.text());
        if (closed) return;
        url = URL.createObjectURL(new Blob([text], { type: 'text/vtt' }));
        setCaptions(url);
        setInvalid(false);
      } catch {
        if (!closed) setInvalid(true);
      }
    };
    void read();
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [subtitle]);
  const [failed, setFailed] = useState(false);
  const [resumed, setResumed] = useState(false);
  const key = 'bgm.video.' + progressKey;
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const save = (): void => {
      if (!Number.isFinite(video.duration)) return;
      try {
        if (video.ended || video.currentTime < 3 || video.currentTime >= video.duration - 3)
          localStorage.removeItem(key);
        else localStorage.setItem(key, String(video.currentTime));
      } catch {
        /* 本地存储不可用时仍允许播放 */
      }
    };
    video.src = url;
    video.focus({ preventScroll: true });
    video.addEventListener('pause', save);
    video.addEventListener('ended', save);
    const timer = window.setInterval(save, 5000);
    return () => {
      window.clearInterval(timer);
      video.removeEventListener('pause', save);
      video.removeEventListener('ended', save);
      save();
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [key, url]);
  useEffect(() => {
    if (ref.current) ref.current.playbackRate = rate;
  }, [rate]);
  return (
    <>
      <video
        ref={ref}
        controls
        controlsList="nodownload noplaybackrate"
        autoPlay
        playsInline
        tabIndex={0}
        aria-label={file.name}
        hidden={failed}
        onKeyDownCapture={handleVideoKey}
        onKeyUpCapture={event => {
          if (event.key !== ' ' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
            return;
          event.preventDefault();
          event.stopPropagation();
        }}
        onError={event => {
          if (event.target === event.currentTarget) setFailed(true);
        }}
        onLoadedMetadata={event => {
          const video = event.currentTarget;
          video.playbackRate = rate;
          try {
            const time = Number(localStorage.getItem(key));
            if (time >= 3 && time < video.duration - 3) {
              video.currentTime = time;
              setResumed(true);
            }
          } catch {
            /* 读取失败时从头播放 */
          }
        }}
        onTimeUpdate={event => {
          if (
            resumed &&
            event.currentTarget.played.length > 0 &&
            event.currentTarget.currentTime - event.currentTarget.played.start(0) > 5
          )
            setResumed(false);
        }}
      >
        <track
          key={captions}
          kind="captions"
          label={subtitle?.name ?? '本地字幕'}
          src={captions}
          default={captions !== undefined}
          onLoad={event => {
            event.currentTarget.track.mode = 'showing';
            setInvalid(!event.currentTarget.track.cues?.length);
          }}
          onError={() => {
            if (captions) setInvalid(true);
          }}
        />
      </video>
      {invalid && !failed ? (
        <button type="button" className="localResume" onClick={() => setInvalid(false)}>
          字幕加载失败，请选择 8 MB 内的 UTF-8 字幕 · 关闭
        </button>
      ) : null}
      {!invalid && resumed && !failed ? (
        <button
          className="localResume"
          type="button"
          onClick={() => {
            if (ref.current) ref.current.currentTime = 0;
            setResumed(false);
            ref.current?.focus();
          }}
        >
          已续播 · 从头播放
        </button>
      ) : null}
      {failed ? (
        <p role="alert">
          无法播放此视频。请检查文件是否完整，或从下载队列打开保存目录，使用支持该编码的播放器。
        </p>
      ) : null}
    </>
  );
}
