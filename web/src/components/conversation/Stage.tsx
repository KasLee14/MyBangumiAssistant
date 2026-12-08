/**
 * 会话容器
 *
 * 职责：负责滚动、贴底跟随、轮次高亮与导航。
 * 边界：不读 store，数据由 props 传入。
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type UIEvent
} from 'react';

import type { MessageBlock, TranscriptItemView } from '../../types/protocol';
import type { TurnGroup } from '../../types/turns';
import { projectTurns } from '../../utils/turns';
import { HoverCard, useHoverCard } from '../hoverCard';
import { buildPool } from '../views';
import { Turn } from './Turn';

/** 首屏渲染的轮次数 */
const FIRST_WINDOW = 8;
/** 每次「加载更早」补的轮次数 */
const EARLIER_STEP = 8;

/** 无条目时流式区的占位轮次 */
const EMPTY_TURN: TurnGroup = { id: 0, turn: 0, meta: null, user: null, process: [], body: [] };

/** 导航点悬停载荷 */
interface RailHint {
  /** 该轮数据 */
  turn: TurnGroup;
  /** 显示用轮次号 */
  ordinal: number;
}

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
  /** 是否正在打开会话 */
  loading: boolean;
  /** 过程区展开状态表 */
  openMap: Readonly<Record<string, boolean>>;
  /** 切换整轮过程开合 */
  onToggleProcess(key: string, open: boolean): void;
  /** 切换单个过程行开合 */
  onToggleRow(key: string, open: boolean): void;
  /** 点击追问胶囊时直接发送 */
  onSendSuggestion?: ((text: string) => void) | undefined;
  /** 输入区槽位 */
  composer?: ReactNode;
  /** 首屏引导内容 */
  hero?: ReactNode;
  /** 乐观回显槽位 */
  pendingEcho?: ReactNode;
}

/** 打开会话时的占位 */
function StageLoading(): ReactNode {
  return (
    <div className="appStageFlow">
      <div className="appStageColumn">
        <div className="appStageLoading" role="status" aria-busy="true">
          <span className="appStageLoadingText">正在打开会话…</span>
          <div className="appStageSkeleton" aria-hidden="true">
            <div className="appStageSkeletonBar appStageSkeletonTitle" />
            <div className="appStageSkeletonBar" />
            <div className="appStageSkeletonBar appStageSkeletonShort" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** 立即滚到指定位置，绕过容器的平滑滚动 */
function scrollInstantly(node: HTMLElement, top: number): void {
  const behavior = node.style.scrollBehavior;
  node.style.scrollBehavior = 'auto';
  node.scrollTop = top;
  node.style.scrollBehavior = behavior;
}

/** 会话容器 */
export function Stage({
  items,
  liveContent,
  liveThinking,
  busy,
  status,
  cancelling,
  startedAt,
  sessionId,
  pacedTail,
  loading,
  openMap,
  onToggleProcess,
  onToggleRow,
  composer,
  hero,
  pendingEcho,
  onSendSuggestion
}: StageProps): ReactNode {
  const [activeTurn, setActiveTurn] = useState<number | null>(null);
  const [windowSize, setWindowSize] = useState(FIRST_WINDOW);
  const hint = useHoverCard<RailHint>();
  const scroller = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const pendingFrame = useRef(0);
  const scrollIdle = useRef(0);
  const earlierAnchor = useRef<number | null>(null);

  const turns = useMemo(() => projectTurns(items), [items]);
  /** 会话数据池：正文里的视图标记从这里取数，跨轮可用 */
  const pool = useMemo(() => buildPool(items), [items]);
  const hiddenTurns = Math.max(0, turns.length - windowSize);
  const visibleTurns = useMemo(
    () => (hiddenTurns === 0 ? turns : turns.slice(hiddenTurns)),
    [turns, hiddenTurns]
  );
  const railTurns = useMemo(() => visibleTurns.filter(turn => turn.user !== null), [visibleTurns]);
  const heroPhase = hero !== undefined && hero !== null;
  const phase = heroPhase && !loading ? 'hero' : 'active';

  useEffect(() => {
    pinned.current = true;
    setActiveTurn(null);
    setWindowSize(FIRST_WINDOW);
  }, [sessionId]);

  useEffect(() => {
    const scrollerNode = scroller.current;
    const content = flow.current;
    if (!scrollerNode || !content) return;
    const pin = (): void => {
      if (!pinned.current) return;
      scrollInstantly(scrollerNode, scrollerNode.scrollHeight);
    };
    const observer = new ResizeObserver(pin);
    observer.observe(content);
    pin();
    return () => observer.disconnect();
  }, [heroPhase, loading, sessionId]);

  const recomputeActiveTurn = useCallback((force = false): void => {
    if (pendingFrame.current && !force) return;
    if (force && pendingFrame.current) {
      cancelAnimationFrame(pendingFrame.current);
      pendingFrame.current = 0;
    }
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
  }, [visibleTurns, heroPhase, recomputeActiveTurn]);

  useEffect(
    () => () => {
      if (pendingFrame.current) cancelAnimationFrame(pendingFrame.current);
      if (scrollIdle.current) clearTimeout(scrollIdle.current);
    },
    []
  );

  const onScroll = (event: UIEvent<HTMLDivElement>): void => {
    const node = event.currentTarget;
    pinned.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80;
    recomputeActiveTurn();
    const last = node.scrollTop;
    if (scrollIdle.current) clearTimeout(scrollIdle.current);
    scrollIdle.current = window.setTimeout(() => {
      scrollIdle.current = 0;
      if (scroller.current?.scrollTop === last) recomputeActiveTurn(true);
    }, 150);
  };

  const loadEarlier = (): void => {
    const node = scroller.current;
    earlierAnchor.current = node === null ? null : node.scrollHeight - node.scrollTop;
    pinned.current = false;
    setWindowSize(size => size + EARLIER_STEP);
  };

  useLayoutEffect(() => {
    const node = scroller.current;
    const anchor = earlierAnchor.current;
    if (node === null || anchor === null) return;
    earlierAnchor.current = null;
    scrollInstantly(node, node.scrollHeight - anchor);
  }, [windowSize]);

  const jumpTo = useCallback((target: TurnGroup): void => {
    document.getElementById(`turn-${target.id}`)?.scrollIntoView({ block: 'start' });
    setActiveTurn(target.turn);
    pinned.current = false;
  }, []);

  return (
    <div className="appStage" data-phase={phase} id="app-stage">
      <div className="appStageBody">
        <div
          className="appStageScroll"
          id="app-stage-scroll"
          ref={scroller}
          onScroll={onScroll}
          data-phase={phase}
        >
          {loading ? (
            <StageLoading />
          ) : heroPhase ? (
            hero
          ) : (
            <div className="appStageFlow" ref={flow}>
              <div className="appStageColumn">
                {hiddenTurns > 0 ? (
                  <button type="button" className="appStageEarlier" onClick={loadEarlier}>
                    加载更早的对话（还有 {hiddenTurns} 轮）
                  </button>
                ) : null}
                {visibleTurns.map((turn, index) => {
                  const current = hiddenTurns + index === turns.length - 1;
                  const active = current && (busy || pacedTail);
                  return (
                    <Turn
                      key={turn.id}
                      turn={turn}
                      running={active}
                      pacedTail={current && pacedTail}
                      live={
                        active
                          ? {
                              content: liveContent,
                              thinking: liveThinking,
                              status,
                              cancelling,
                              startedAt
                            }
                          : null
                      }
                      animate={busy && current}
                      sessionId={sessionId}
                      pool={pool}
                      openMap={openMap}
                      onToggleProcess={onToggleProcess}
                      onToggleRow={onToggleRow}
                      onSendSuggestion={onSendSuggestion}
                    />
                  );
                })}
                {pendingEcho}
                {turns.length === 0 && (busy || pacedTail) ? (
                  <Turn
                    turn={EMPTY_TURN}
                    running
                    pacedTail={pacedTail}
                    live={{
                      content: liveContent,
                      thinking: liveThinking,
                      status,
                      cancelling,
                      startedAt
                    }}
                    animate
                    sessionId={sessionId}
                    pool={pool}
                    openMap={openMap}
                    onToggleProcess={onToggleProcess}
                    onToggleRow={onToggleRow}
                  />
                ) : null}
              </div>
            </div>
          )}
        </div>
        {!loading && !heroPhase && railTurns.length >= 2 ? (
          <nav className="appRail" aria-label="轮次导航">
            {railTurns.map((turn, index) => {
              const ordinal = hiddenTurns + index + 1;
              return (
                <button
                  key={turn.id}
                  type="button"
                  className="appRailButton"
                  data-active={turn.turn === activeTurn}
                  aria-label={`跳到第 ${ordinal} 轮`}
                  {...hint.bind({ turn, ordinal })}
                  onClick={() => jumpTo(turn)}
                />
              );
            })}
          </nav>
        ) : null}
        {hint.payload === null || hint.anchor === null ? null : (
          <HoverCard anchor={hint.anchor} open placement="left" label="该轮用户消息">
            <div className="appHoverCardMeta">{`第 ${hint.payload.ordinal} 轮`}</div>
            <div className="appHoverCardText">{hint.payload.turn.user?.text ?? ''}</div>
          </HoverCard>
        )}
      </div>
      {composer}
    </div>
  );
}
