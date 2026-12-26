/**
 * 会话容器
 *
 * 职责：负责滚动跟随、会话切换过渡与轮次导航。
 * 边界：不读 store，数据由 props 传入。
 */
import { Skeleton } from '@noir/ui';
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

import type { SettledEcho } from '../../store/reducers/stream';
import type { MessageBlock, TranscriptItemView } from '../../types/protocol';
import type { TurnGroup } from '../../types/turns';
import { projectTurns } from '../../utils/turns';
import { HoverCard, useHoverCard } from '../hoverCard';
import { onDemand } from '../onDemand';
import { buildPool } from '../views/pool';
import { useConversationFollow } from './useConversationFollow';

/** 首轮输入时预取正文及工具视图 */
const TurnModule = onDemand(async () => (await import('./Turn')).Turn);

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
  /** 回显落到正式条目的对应关系 */
  settledEcho: SettledEcho | null;
  /** 首帧尚未到达 */
  loading: boolean;
  /** 正在打开另一个会话 */
  switching: boolean;
  /** 过程区展开状态表 */
  openMap: Readonly<Record<string, boolean>>;
  /** 切换整轮过程开合 */
  onToggleProcess(key: string, open: boolean): void;
  /** 切换单个过程行开合 */
  onToggleRow(key: string, open: boolean): void;
  /** 点击追问胶囊时直接发送 */
  onSendSuggestion?: ((text: string) => void) | undefined;
  /** 点击重试时重发原问题 */
  onRetry?: ((text: string) => void) | undefined;
  /** 点击修改条件时把原问题放回输入框 */
  onEdit?: ((text: string) => void) | undefined;
  /** 输入区槽位 */
  composer?: ReactNode;
  /** 首屏引导内容 */
  hero?: ReactNode;
  /** 乐观回显槽位 */
  pendingEcho?: ReactNode;
  /** 发送或切换失败的收尾提示 */
  recovery?: ReactNode;
}

/** 打开会话时的占位 */
function StageLoading(): ReactNode {
  return (
    <div className="appStageFlow">
      <div className="appStageColumn">
        <div className="appStageLoading" role="status" aria-busy="true">
          <span className="appStageLoadingText">正在打开会话…</span>
          <div className="appStageSkeleton" aria-hidden="true">
            <Skeleton className="appStageSkeletonBar appStageSkeletonTitle" />
            <Skeleton className="appStageSkeletonBar" />
            <Skeleton className="appStageSkeletonBar appStageSkeletonShort" />
          </div>
        </div>
      </div>
    </div>
  );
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
  settledEcho,
  loading: sessionLoading,
  switching,
  openMap,
  onToggleProcess,
  onToggleRow,
  composer,
  hero,
  pendingEcho,
  recovery,
  onSendSuggestion,
  onRetry,
  onEdit
}: StageProps): ReactNode {
  const [activeTurn, setActiveTurn] = useState<number | null>(null);
  const [windowSize, setWindowSize] = useState(FIRST_WINDOW);
  const hint = useHoverCard<RailHint>();
  const prefetched = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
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
  const needsTurn = turns.length > 0 || busy || pacedTail;
  const { View: Turn, error } = TurnModule.useView(needsTurn);
  const loading = sessionLoading || (needsTurn && !Turn);
  const prepareTurn = (event: { target: EventTarget }): void => {
    if (
      !(event.target instanceof Element) ||
      !event.target.closest('textarea, [data-prepare-turn]')
    )
      return;
    if (!heroPhase || prefetched.current) return;
    prefetched.current = true;
    void TurnModule.preload().catch(() => {
      prefetched.current = false;
    });
  };
  const phase = heroPhase && !loading ? 'hero' : 'active';
  const sentCount =
    items.filter(item => item.kind === 'user').length + (pendingEcho === undefined ? 0 : 1);

  const follow = useConversationFollow({
    scroller,
    content: flow,
    sessionId: loading ? '' : sessionId,
    sentCount,
    enabled: !loading && !heroPhase
  });

  useEffect(() => {
    setActiveTurn(null);
    setWindowSize(FIRST_WINDOW);
  }, [sessionId]);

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
      const rows = node.querySelectorAll<HTMLElement>('[data-turn]');
      let start = 0;
      let end = rows.length;
      while (start < end) {
        const middle = Math.floor((start + end) / 2);
        const row = rows[middle];
        if (row && row.getBoundingClientRect().top <= edge) start = middle + 1;
        else end = middle;
      }
      let latest: number | null = null;
      for (let index = 0; index < start; index++) {
        const id = Number(rows[index]?.dataset.turn);
        if (!Number.isNaN(id) && (latest === null || id > latest)) latest = id;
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
    recomputeActiveTurn();
    const node = event.currentTarget;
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
    follow.detach();
    setWindowSize(size => size + EARLIER_STEP);
  };

  useLayoutEffect(() => {
    const node = scroller.current;
    const anchor = earlierAnchor.current;
    if (node === null || anchor === null) return;
    earlierAnchor.current = null;
    const behavior = node.style.scrollBehavior;
    node.style.scrollBehavior = 'auto';
    node.scrollTop = node.scrollHeight - anchor;
    node.style.scrollBehavior = behavior;
  }, [windowSize]);

  const jumpTo = useCallback(
    (target: TurnGroup): void => {
      document.getElementById(`turn-${target.id}`)?.scrollIntoView({ block: 'start' });
      setActiveTurn(target.turn);
      follow.detach();
    },
    [follow]
  );

  return (
    <div
      className="appStage"
      data-phase={phase}
      id="app-stage"
      onFocusCapture={prepareTurn}
      onPointerDownCapture={prepareTurn}
    >
      <div className="appStageBody">
        <div
          className="appStageScroll"
          id="app-stage-scroll"
          ref={scroller}
          onScroll={onScroll}
          data-phase={phase}
        >
          {loading ? (
            (error ?? <StageLoading />)
          ) : heroPhase ? (
            hero
          ) : (
            <div className="appStageFlow" ref={flow} key={sessionId}>
              <div className="appStageColumn">
                {hiddenTurns > 0 ? (
                  <button type="button" className="appStageEarlier" onClick={loadEarlier}>
                    加载更早的对话（还有 {hiddenTurns} 轮）
                  </button>
                ) : null}
                {Turn &&
                  visibleTurns.map((turn, index) => {
                    const current = hiddenTurns + index === turns.length - 1;
                    const active = current && (busy || pacedTail);
                    return (
                      <Turn
                        key={turn.id}
                        turn={turn}
                        running={busy && current}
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
                        latest={current}
                        sessionId={sessionId}
                        sendId={
                          settledEcho !== null && settledEcho.itemId === turn.user?.id
                            ? settledEcho.sendId
                            : undefined
                        }
                        pool={pool}
                        openMap={openMap}
                        onToggleProcess={onToggleProcess}
                        onToggleRow={onToggleRow}
                        onSendSuggestion={onSendSuggestion}
                        onRetry={onRetry}
                        onEdit={onEdit}
                      />
                    );
                  })}
                {pendingEcho}
                {recovery}
                {Turn && turns.length === 0 && (busy || pacedTail) ? (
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
                    onRetry={onRetry}
                  />
                ) : null}
              </div>
            </div>
          )}
        </div>
        {switching && !loading && !heroPhase ? (
          <div className="appStageWait" aria-hidden="true">
            <span className="appStageWaitLine" />
          </div>
        ) : null}
        {!follow.atBottom && !heroPhase ? (
          <button type="button" className="appStageLatest" onClick={follow.pin}>
            回到最新
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 3v9.4M4.4 9l3.6 3.6L11.6 9" />
            </svg>
          </button>
        ) : null}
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
