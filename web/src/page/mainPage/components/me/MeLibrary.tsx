/**
 * 本地资源页
 *
 * 职责：按番剧浏览下载目录，提供选集播放与删除确认。
 * 边界：扫描和文件变更由宿主执行，界面只提交文件标识。
 */
import { Button, Dialog, IconButton } from '@noir/ui';
import { useEffect, useState, type ReactNode } from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';
import { LocalPlayer } from '../../../../components/me/LocalPlayer';
import { useActions } from '../../../../store';
import type { LibrarySeries, LibraryVideo, LibraryView } from '../../../../types/protocol';
import { deleteLibraryVideos, revealLibraryVideo, scanLibrary } from '../../../../utils/api';
import { sizeLabel } from '../../../../utils/meLibrary';

import '../../styles/library.css';

/** 汇总视频占用空间 */
function total(files: LibraryVideo[]): number {
  return files.reduce((sum, item) => sum + item.size, 0);
}

/** 筛选本地番剧与文件名 */
export function filterLibrary(series: LibrarySeries[], query: string): LibrarySeries[] {
  const needle = query.trim().toLowerCase();
  return series.filter(
    item =>
      item.title.toLowerCase().includes(needle) ||
      item.videos.some(
        video => video.name.toLowerCase().includes(needle) || video.label.includes(needle)
      )
  );
}

/** 显示可展开的视频列表 */
function SeriesRow({
  series,
  initial,
  onPlay,
  onReveal,
  onDelete
}: {
  series: LibrarySeries;
  initial: boolean;
  onPlay(id: string): void;
  onReveal(id: string): void;
  onDelete(files: LibraryVideo[]): void;
}): ReactNode {
  const [open, setOpen] = useState(initial);
  const [broken, setBroken] = useState(false);
  const { title, image, videos } = series;
  const folderButton = (file: LibraryVideo): ReactNode => (
    <IconButton
      variant="ghost"
      className="meActionIcon"
      title="打开所在文件夹"
      aria-label={'打开所在文件夹 · ' + file.name}
      onClick={() => onReveal(file.id)}
    >
      <MeIcon name="folder" size={16} />
    </IconButton>
  );
  return (
    <section className="libSeries">
      <div className="libHeading">
        <button
          type="button"
          className="libToggle"
          aria-expanded={open}
          onClick={() => setOpen(value => !value)}
        >
          <span className="libCover">
            {image && !broken ? (
              <img src={image} alt="" loading="lazy" onError={() => setBroken(true)} />
            ) : (
              title.slice(0, 1)
            )}
          </span>
          <span className="libTitle">
            <strong title={title}>{title}</strong>
            <small>
              {videos.length} 个视频 · {sizeLabel(total(videos))}
            </small>
          </span>
          <MeIcon name="right" size={16} />
        </button>
        <Button className="meAction" onClick={() => onPlay(videos[0]!.id)}>
          <MeIcon name="play" size={14} />
          播放
        </Button>
        {folderButton(videos[0]!)}
        <IconButton
          variant="ghost"
          className="meActionIcon"
          data-danger="true"
          title="删除本组视频"
          aria-label={'删除《' + title + '》的全部视频'}
          onClick={() => onDelete(videos)}
        >
          <MeIcon name="trash" size={16} />
        </IconButton>
      </div>
      {open ? (
        <ul className="libEpisodes">
          {videos.map(file => (
            <li key={file.id}>
              <button
                type="button"
                className="libFile"
                title={file.name}
                onClick={() => onPlay(file.id)}
              >
                <MeIcon name="play" size={15} />
                <b>{file.label}</b>
                <span>{file.name}</span>
                <small>{sizeLabel(file.size)}</small>
              </button>
              {folderButton(file)}
              <IconButton
                variant="ghost"
                className="meActionIcon"
                data-danger="true"
                title="删除视频"
                aria-label={'删除 ' + file.name}
                onClick={() => onDelete([file])}
              >
                <MeIcon name="trash" size={15} />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** 装配扫描、搜索、选集和删除 */
export function MeLibrary({
  revision,
  query,
  root,
  onCount,
  onSettings
}: {
  revision: string;
  query: string;
  root: string | undefined;
  onCount(count: number | null): void;
  onSettings(): void;
}): ReactNode {
  const actions = useActions();
  const [view, setView] = useState<LibraryView | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [sortSize, setSortSize] = useState(false);
  const [playing, setPlaying] = useState<{ series: LibrarySeries; id: string } | null>(null);
  const [pending, setPending] = useState<{ title: string; files: LibraryVideo[] } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');
  const refresh = (): void => setVersion(value => value + 1);
  useEffect(() => {
    const request = new AbortController();
    setLoading(true);
    setView(null);
    setError('');
    void scanLibrary(request.signal)
      .then(result => {
        if (request.signal.aborted) return;
        setView(result);
        onCount(result.series.length);
      })
      .catch((failure: unknown) => {
        if (request.signal.aborted) return;
        setView(null);
        onCount(null);
        setError(failure instanceof Error ? failure.message : '读取目录失败，请重新扫描。');
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [revision, version, onCount]);

  const sortLabel = sortSize ? '按大小 ↓' : '按名称 ↑';
  const reveal = async (id: string): Promise<void> => {
    setNotice('');
    try {
      const result = await revealLibraryVideo(id);
      if (!result.opened) setNotice(result.message ?? '无法打开所在文件夹。');
    } catch (failure) {
      setNotice(failure instanceof Error ? failure.message : '无法打开所在文件夹。');
    }
  };

  const remove = async (): Promise<void> => {
    if (!pending || deleting) return;
    setDeleting(true);
    try {
      const result = await deleteLibraryVideos(pending.files.map(item => item.id));
      setNotice(['已删除 ' + result.deleted + ' 个视频。', result.message].join(' '));
      if (pending.files.some(item => item.releaseId !== null)) void actions.loadDownloads(true);
    } catch (failure) {
      setNotice(failure instanceof Error ? failure.message : '删除失败，请刷新后重试。');
    } finally {
      setPending(null);
      setDeleting(false);
      refresh();
    }
  };

  const all = view?.series ?? [];
  const rows = filterLibrary(all, query);
  if (sortSize) rows.sort((a, b) => total(b.videos) - total(a.videos));
  const files = all.flatMap(item => item.videos);
  const path = view?.root ?? root ?? '下载目录';
  return (
    <div className="libPage">
      <div className="libToolbar">
        <div className="libSummary">
          <strong>
            {loading
              ? '正在扫描…'
              : error
                ? '读取失败'
                : all.length +
                  ' 部番剧 · ' +
                  files.length +
                  ' 个视频' +
                  (files.length ? ' · ' + sizeLabel(total(files)) : '')}
          </strong>
          <button
            type="button"
            className="libPath"
            title={path + ' · 修改下载目录'}
            onClick={onSettings}
          >
            <MeIcon name="folder" size={14} />
            <span>{path}</span>
            <MeIcon name="tune" size={13} />
          </button>
        </div>
        <IconButton
          variant="ghost"
          title={sortLabel}
          aria-label={sortLabel}
          onClick={() => setSortSize(value => !value)}
        >
          <MeIcon name={sortSize ? 'sortSize' : 'sortName'} size={18} />
        </IconButton>
        <IconButton
          variant="ghost"
          title="重新扫描"
          aria-label="重新扫描"
          disabled={loading || deleting}
          onClick={() => {
            setNotice('');
            refresh();
          }}
        >
          <MeIcon name="sync" size={17} />
        </IconButton>
      </div>
      {notice ? (
        <p role="status" className="meNote">
          {notice}
        </p>
      ) : null}
      {view?.warning ? (
        <p role="status" className="meInlineError">
          {view.warning}
        </p>
      ) : null}
      {rows.map((series, index) => (
        <SeriesRow
          key={series.id}
          series={series}
          initial={index === 0}
          onReveal={id => void reveal(id)}
          onPlay={id => setPlaying({ series, id })}
          onDelete={videos => setPending({ title: series.title, files: videos })}
        />
      ))}
      {!loading && !rows.length ? (
        <div className="meEmpty">
          <MeIcon name="folder" size={32} />
          <p>{error || (all.length ? '没有匹配的番剧或视频。' : '下载目录里还没有视频。')}</p>
          {!all.length ? (
            <button type="button" className="mePlain" onClick={onSettings}>
              设置下载目录
            </button>
          ) : null}
        </div>
      ) : null}
      {playing ? (
        <LocalPlayer
          series={playing.series}
          fileId={playing.id}
          onClose={() => setPlaying(null)}
          onPick={id => setPlaying({ ...playing, id })}
        />
      ) : null}
      {pending ? (
        <Dialog
          open
          className="meDialog"
          title="删除本地视频"
          onClose={() => {
            if (!deleting) setPending(null);
          }}
        >
          <p className="dlgHint">
            将永久删除《{pending.title}》的 {pending.files.length} 个视频（
            {sizeLabel(total(pending.files))}），无法撤销。字幕、图片和文件夹会保留。
          </p>
          <ul className="libConfirm">
            {pending.files.map(file => (
              <li key={file.id}>{file.name}</li>
            ))}
          </ul>
          {pending.files.some(item => item.releaseId !== null) ? (
            <p className="dlgHint">
              删完某个任务的全部视频后，也会移出对应下载任务。保留的合集任务可能会重新下载缺失的文件。
            </p>
          ) : null}
          {pending.files.length > 500 ? (
            <p className="dlgHint">一次最多删除 500 个视频，请逐集删除。</p>
          ) : null}
          <div className="dlgActions dlgActionsEnd">
            <Button
              type="button"
              variant="ghost"
              disabled={deleting}
              onClick={() => setPending(null)}
            >
              取消
            </Button>
            <button
              type="button"
              className="meDangerBtn"
              disabled={deleting || pending.files.length > 500}
              onClick={() => {
                void remove();
              }}
            >
              {deleting ? '删除中…' : '永久删除'}
            </button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
