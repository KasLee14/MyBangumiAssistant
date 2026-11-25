/**
 * 会话容器
 *
 * 职责：负责滚动、贴底跟随、轮次高亮与导航。
 * 边界：不读 store，数据由 props 传入。
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type UIEvent } from 'react';
import type { MessageBlock, TranscriptItemView } from '../../types/protocol';
import { projectTurns } from '../../utils/turns';
import { Streaming } from './Streaming';
import { Turn } from './Turn';

/** 会话容器入参 */
export interface StageProps {
  /** 全部条目 */
  items: TranscriptItemView[];
  /** 流式内容块 */
  liveContent: MessageBlock[];
  /** 流式思考正文 */
  liveThinking: string;
  /** 是否有轮次在途 */
  busy: boolean;
  /** 状态文案 */
  status: string;
  /** 是否正在停止 */
  cancelling: boolean;
  /** 本轮开始时间戳 */
  startedAt: number;
  /** 当前会话 id */
  sessionId: string;
  /** 是否处于收尾播放 */
  pacedTail: boolean;
  /** 展开计数 */
  reveal: number;
  /** 过程区展开状态表 */
  openMap: Readonly<Record<string, boolean>>;
  /** 切换整轮过程开合 */
  onToggleProcess(key: string, open: boolean): void;
  /** 切换单个过程行开合 */
  onToggleRow(key: string, open: boolean): void;
  /** 接受确认 */
  onConfirm(id: string): void;
  /** 拒绝确认 */
  onReject(id: string): void;
  /** 输入区槽位 */
  composer?: ReactNode;
  /** 首屏引导内容 */
  hero?: ReactNode;
  /** 乐观回显槽位 */
  pendingEcho?: ReactNode;
}

/** 会话容器 */
export function Stage({
  items, liveContent, liveThinking, busy, status, cancelling, startedAt,
  sessionId, reveal, pacedTail, openMap, onToggleProcess, onToggleRow, onConfirm, onReject,
  composer, hero, pendingEcho,
}: StageProps): ReactNode {
  const [activeTurn, setActiveTurn] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const pendingFrame = useRef(0);
  const scrollIdle = useRef(0);

  const turns = useMemo(() => projectTurns(items), [items]);
  const railTurns = useMemo(() => turns.filter(turn => turn.user !== null), [turns]);
  const heroPhase = hero !== undefined && hero !== null;

  useEffect(() => {
    pinned.current = true;
    setActiveTurn(null);
  }, [sessionId]);

  useEffect(() => {
    const scrollerNode = scroller.current;
    const content = flow.current;
    if (!scrollerNode || !content) return;
    const pin = (): void => {
      if (!pinned.current) return;
      scrollerNode.scrollTop = scrollerNode.scrollHeight;
    };
    const observer = new ResizeObserver(pin);
    observer.observe(content);
    pin();
    return () => observer.disconnect();
  }, [heroPhase, sessionId]);

  const recomputeActiveTurn = useCallback((force = false): void => {
    if (pendingFrame.current && !force) return;
    if (force && pendingFrame.current) { cancelAnimationFrame(pendingFrame.current); pendingFrame.current = 0; }
    pendingFrame.current = requestAnimationFrame(() => {
      pendingFrame.current = 0;
      const node = scroller.current;
      if (!node) return;
      const edge = node.getBoundingClientRect().top + node.clientHeight * 0.3;
      let latest: number | null = null;
      for (const element of node.querySelectorAll<HTMLElement>('[data-turn]')) {
        if (element.getBoundingClientRect().top <= edge) {
          const id = Number(element.dataset.turn);
          if (!Number.isNaN(id) && (latest === null || id > latest)) latest = id;
        }
      }
      setActiveTurn(current => (current === latest ? current : latest));
    });
  }, []);

  useEffect(() => {
    if (heroPhase) return;
    recomputeActiveTurn();
  }, [turns, heroPhase, recomputeActiveTurn]);

  useEffect(() => () => {
    if (pendingFrame.current) cancelAnimationFrame(pendingFrame.current);
    if (scrollIdle.current) clearTimeout(scrollIdle.current);
  }, []);

  const onScroll = (event: UIEvent<HTMLDivElement>): void => {
    const node = event.currentTarget;
    pinned.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80;
    const last = node.scrollTop;
    recomputeActiveTurn();
    if (scrollIdle.current) clearTimeout(scrollIdle.current);
    scrollIdle.current = window.setTimeout(() => {
      scrollIdle.current = 0;
      if (scroller.current && scroller.current.scrollTop === last) recomputeActiveTurn(true);
    }, 150);
  };

  const jumpTo = useCallback((id: number): void => {
    document.getElementById(`turn-${id}`)?.scrollIntoView({ block: 'start' });
    setActiveTurn(id);
    pinned.current = false;
  }, []);

  return (
    <div className="appStage" data-phase={heroPhase ? 'hero' : 'active'} id="app-stage">
      <div className="appStageBody">
        <div className="appStageScroll" id="app-stage-scroll" ref={scroller} onScroll={onScroll} data-phase={heroPhase ? 'hero' : 'active'}>
          {heroPhase ? hero : (
            <div className="appStageFlow" ref={flow}>
              <div className="appStageColumn">
                {turns.map((turn, index) => (
                  <Turn
                    key={turn.id}
                    turn={turn}
                    running={busy && index === turns.length - 1}
                    hideAssistant={pacedTail && index === turns.length - 1}
                    reveal={reveal}
                    openMap={openMap}
                    onToggleProcess={onToggleProcess}
                    onToggleRow={onToggleRow}
                    onConfirm={onConfirm}
                    onReject={onReject}
                  />
                ))}
                {pendingEcho}
                <Streaming
                  liveContent={liveContent}
                  liveThinking={liveThinking}
                  busy={busy}
                  status={status}
                  cancelling={cancelling}
                  startedAt={startedAt}
                />
              </div>
            </div>
          )}
        </div>
        {!heroPhase && railTurns.length >= 2 ? (
          <nav className="appRail" aria-label="轮次导航">
            {railTurns.map((turn, index) => (
              <button
                key={turn.id}
                type="button"
                className="appRailButton"
                data-active={turn.id === activeTurn}
                aria-label={`跳到第 ${index + 1} 轮`}
                title={`第 ${index + 1} 轮`}
                onClick={() => jumpTo(turn.id)}
              />
            ))}
          </nav>
        ) : null}
      </div>
      {composer}
    </div>
  );
}
