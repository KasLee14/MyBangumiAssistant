/**
 * 本地播放入口
 *
 * 职责：统一对话和主页的播放请求与下载进度轮询。
 * 边界：只允许已完成的本地任务，不调用下载器。
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { useActions, useAppSelector } from '../../store';
import { isLiveRecord } from '../../utils/meLibrary';
import { LocalPlayer } from './LocalPlayer';

/** 提供共享播放状态 */
const Playback = createContext<{ playing: boolean; play(id: string): void }>({
  playing: false,
  play: () => undefined
});

/** 获取本地播放入口 */
export function usePlayback(): { playing: boolean; play(id: string): void } {
  return useContext(Playback);
}

/** 在主界面保留唯一的播放器 */
export function PlaybackProvider({ children }: { children: ReactNode }): ReactNode {
  const actions = useActions();
  const records = useAppSelector(state => state.me.downloads?.records);
  const [id, setId] = useState<string | null>(null);
  const current = records?.find(row => row.releaseId === id && row.status === 'completed');
  const live = records?.some(isLiveRecord);

  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void actions.loadDownloads(true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [actions, live]);

  return (
    <Playback.Provider value={{ playing: current !== undefined, play: setId }}>
      {children}
      {current && records ? (
        <LocalPlayer
          record={current}
          records={records}
          onPick={setId}
          onClose={() => setId(null)}
        />
      ) : null}
    </Playback.Provider>
  );
}
