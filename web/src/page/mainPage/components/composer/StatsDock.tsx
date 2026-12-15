/**
 * 输入卡底栏
 *
 * 职责：渲染 token 胶囊与上下文占用环及其浮层。
 * 边界：不做用量统计，读数由宿主给出。
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject
} from 'react';
import { createPortal } from 'react-dom';

import type { ContextUsageView, TokenUsageView } from '../../../../types/protocol';
import { NumberTween } from './NumberTween';

/** 底栏入参 */
interface StatsDockProps {
  /** token 用量 */
  tokenUsage: TokenUsageView | null;
  /** 上下文占用 */
  contextUsage: ContextUsageView | null;
  /** 是否用滚动数字 */
  countUp?: boolean;
}

/** 滚动读数时长，秒 */
const COUNT_UP_DURATION = 0.5;

/** 圆环半径 */
const RADIUS = 5.5;
/** 圆环周长 */
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** 占用警示阈值 */
const CONTEXT_WARN_PERCENT = 90;

/** 浮层与触发器间距 */
const PANEL_GAP = 8;
/** 距视口最小留白 */
const PANEL_MARGIN = 12;

/** 紧凑 token 数 */
function formatTokens(value: number): string {
  const scaled = (candidate: number): string =>
    candidate >= 100 ? String(Math.round(candidate)) : String(Math.round(candidate * 10) / 10);
  if (value < 1_000) return String(value);
  if (value < 1_000_000) return `${scaled(value / 1_000)}K`;
  return `${scaled(value / 1_000_000)}M`;
}

/** 精确 token 数 */
function formatExactTokens(value: number): string {
  return value.toLocaleString('zh-CN');
}

/** 数据堆图标 */
function DatabaseIcon(): ReactNode {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4">
      <ellipse cx="8" cy="4" rx="5" ry="2.1" />
      <path d="M3 4v8c0 1.16 2.24 2.1 5 2.1s5-.94 5-2.1V4" />
      <path d="M3 8c0 1.16 2.24 2.1 5 2.1s5-.94 5-2.1" />
    </svg>
  );
}

/** 浮层位置与开关 */
function usePopup(available: boolean): {
  open: boolean;
  rootRef: RefObject<HTMLSpanElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  position: CSSProperties | null;
  toggle(): void;
} {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const rootRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!available && open) setOpen(false);
  }, [available, open]);

  const place = useCallback((): void => {
    const anchor = rootRef.current;
    const panel = panelRef.current;
    if (anchor === null || panel === null) return;
    const rect = anchor.getBoundingClientRect();
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    const viewportWidth = document.documentElement.clientWidth;
    const left = Math.min(
      Math.max(PANEL_MARGIN, rect.left + rect.width / 2 - width / 2),
      Math.max(PANEL_MARGIN, viewportWidth - width - PANEL_MARGIN)
    );
    const top = Math.max(PANEL_MARGIN, rect.top - PANEL_GAP - height);
    setPosition({ left, top });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const anchor = rootRef.current;
      const panel = panelRef.current;
      const inside = anchor?.contains(target) === true || panel?.contains(target) === true;
      if (!inside) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return { open, rootRef, panelRef, position, toggle: () => setOpen(value => !value) };
}

/** 浮层外壳 */
function PopupSurface({
  panelRef,
  position,
  label,
  className,
  children
}: {
  /** 面板引用 */
  panelRef: RefObject<HTMLDivElement | null>;
  /** 视口坐标 */
  position: CSSProperties | null;
  /** 无障碍名 */
  label: string;
  /** 附加类名 */
  className?: string;
  /** 内容 */
  children: ReactNode;
}): ReactNode {
  return createPortal(
    <div
      ref={panelRef}
      className={`appGlass statsPanel${className === undefined ? '' : ` ${className}`}`}
      role="dialog"
      aria-label={label}
      style={position ?? { left: 0, top: 0, visibility: 'hidden' }}
    >
      <div className="statsPanelBody">{children}</div>
    </div>,
    document.body
  );
}

/** 明细面板一行 */
function Row({ label, value }: { label: string; value: string }): ReactNode {
  return (
    <div className="statsRow">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** 累计量胶囊 */
function UsagePill({ usage, countUp }: { usage: TokenUsageView; countUp: boolean }): ReactNode {
  const { open, rootRef, panelRef, position, toggle } = usePopup(true);
  const billed = usage.input + usage.cacheRead + usage.cacheWrite;
  const total = billed + usage.output;
  const totalText = `${formatTokens(total)} tok`;
  const hitText = usage.cacheHitPercent === null ? null : `缓存命中 ${usage.cacheHitPercent}%`;

  return (
    <span ref={rootRef} className="statsAnchor">
      <button
        type="button"
        className="statsPill"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={hitText === null ? totalText : `${totalText}，${hitText}`}
        onClick={toggle}
      >
        <DatabaseIcon />
        <span className="statsLabel">
          {totalText}
          {hitText !== null ? (
            <>
              <span className="statsSep" aria-hidden>
                ·
              </span>
              {hitText}
            </>
          ) : null}
        </span>
      </button>
      {open ? (
        <PopupSurface panelRef={panelRef} position={position} label="Token 用量">
          <div className="statsTitle">
            <span className="statsTitleLabel">
              <DatabaseIcon />
              Token 用量
            </span>
            <span className="statsTitleValue">
              {countUp ? (
                <>
                  <NumberTween to={total} separator="," duration={COUNT_UP_DURATION} /> tok
                </>
              ) : (
                `${formatExactTokens(total)} tok`
              )}
            </span>
          </div>
          <dl className="statsRows">
            {usage.cacheHitPercent !== null ? (
              <Row label="缓存命中" value={`${usage.cacheHitPercent}%`} />
            ) : null}
            <Row label="未缓存输入" value={formatExactTokens(usage.input)} />
            <Row label="缓存读取" value={formatExactTokens(usage.cacheRead)} />
            {usage.cacheWrite !== 0 ? (
              <Row label="缓存写入" value={formatExactTokens(usage.cacheWrite)} />
            ) : null}
            <Row label="输出" value={formatExactTokens(usage.output)} />
            {usage.modelRequests !== undefined && (
              <Row
                label="模型请求 / 工具调用"
                value={`${usage.modelRequests} / ${usage.toolCalls ?? 0}`}
              />
            )}
            {usage.estimatedCny !== undefined ? (
              <Row label="主对话预估" value={`¥${usage.estimatedCny.toFixed(4)}`} />
            ) : usage.cost > 0 ? (
              <Row label="主对话预估" value={`USD ${usage.cost.toFixed(4)}`} />
            ) : null}
          </dl>
        </PopupSurface>
      ) : null}
    </span>
  );
}

/** 上下文占用环 */
function ContextRing({ usage, countUp }: { usage: ContextUsageView; countUp: boolean }): ReactNode {
  const { open, rootRef, panelRef, position, toggle } = usePopup(true);
  const shown = Math.min(100, usage.percent);
  const reading = `${Math.round(shown)}%`;
  const label = `上下文已用 ${reading}`;
  const warn = shown >= CONTEXT_WARN_PERCENT;

  return (
    <span ref={rootRef} className="statsAnchor contextAnchor">
      <button
        type="button"
        className="contextTrigger"
        data-warn={warn}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={toggle}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
          <circle className="contextTrack" cx="8" cy="8" r={RADIUS} />
          <circle
            className="contextFill"
            cx="8"
            cy="8"
            r={RADIUS}
            strokeDasharray={`${(CIRCUMFERENCE * shown) / 100} ${CIRCUMFERENCE}`}
            transform="rotate(-90 8 8)"
          />
        </svg>
        <span>
          {countUp ? (
            <>
              <NumberTween to={Math.round(shown)} duration={COUNT_UP_DURATION} />%
            </>
          ) : (
            reading
          )}
        </span>
      </button>
      {open ? (
        <PopupSurface
          panelRef={panelRef}
          position={position}
          label="上下文已用"
          className="contextPanel"
        >
          <div className="contextHeader">
            <span className="contextHeadline">上下文已用</span>
            <span className="contextPercent">{reading}</span>
            <span className="contextFigures">
              {`~${formatTokens(usage.tokens)} / ${formatTokens(usage.contextWindow)}`}
            </span>
          </div>
          <div className="contextBar">
            <div
              className="contextSegment"
              data-warn={warn}
              style={{ '--context-width': `${shown}%` } as CSSProperties}
            />
          </div>
        </PopupSurface>
      ) : null}
    </span>
  );
}

/** 输入卡底栏 */
export function StatsDock({
  tokenUsage,
  contextUsage,
  countUp = false
}: StatsDockProps): ReactNode {
  if (tokenUsage === null && contextUsage === null) return null;
  return (
    <div className="statsDock" data-composer-stats>
      {tokenUsage !== null ? <UsagePill usage={tokenUsage} countUp={countUp} /> : null}
      {contextUsage !== null ? <ContextRing usage={contextUsage} countUp={countUp} /> : null}
    </div>
  );
}
