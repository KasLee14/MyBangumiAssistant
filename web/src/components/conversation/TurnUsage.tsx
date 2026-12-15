/**
 * 本轮用量
 *
 * 职责：渲染用量胶囊与明细浮层。
 * 边界：不改数据，只格式化用量读数。
 */
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode
} from 'react';
import { createPortal } from 'react-dom';

import type { TurnUsageView } from '../../types/protocol';
import { UsageIcon } from './ActionIcons';

/** 浮层与触发点的间距 */
const PANEL_GAP = 6;

/** 浮层定位 */
interface PanelAnchor {
  /** 距视口右边的像素 */
  right: number;
  /** 向上展开时距视口底部的像素 */
  bottom?: number;
  /** 向下展开时距视口顶部的像素 */
  top?: number;
}

/** 格式化 token 读数 */
function formatTokens(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(value);
}

/** 缓存命中率，没有读取时为 null */
function cacheHitPercent(usage: TurnUsageView): number | null {
  const prompt = usage.total - usage.output;
  if (usage.cacheRead <= 0 || prompt <= 0) return null;
  return (usage.cacheRead / prompt) * 100;
}

/** 明细行 */
function UsageRow({
  label,
  value,
  hint
}: {
  /** 行名 */
  label: string;
  /** 读数 */
  value: number;
  /** 读数附注 */
  hint?: string | undefined;
}): ReactNode {
  if (value <= 0) return null;
  return (
    <div className="turnUsageRow">
      <dt>{label}</dt>
      <dd>
        {value.toLocaleString('zh-CN')}
        {hint ? <span className="turnUsageHint">{hint}</span> : null}
      </dd>
    </div>
  );
}

/** 用量胶囊与浮层 */
export const TurnUsage = memo(function TurnUsage({
  usage
}: {
  /** 本轮用量合计 */
  usage: TurnUsageView;
}): ReactNode {
  const [anchor, setAnchor] = useState<PanelAnchor | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const hit = cacheHitPercent(usage);

  const close = useCallback((): void => {
    setAnchor(null);
  }, []);

  useLayoutEffect(() => {
    if (anchor === null || anchor.top !== undefined) return;
    const node = panel.current;
    const origin = trigger.current;
    if (node === null || origin === null) return;
    if (node.getBoundingClientRect().top >= 8) return;
    const rect = origin.getBoundingClientRect();
    setAnchor({ right: anchor.right, top: rect.bottom + PANEL_GAP });
  }, [anchor]);

  useEffect(() => {
    if (anchor === null) return;
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node | null;
      if (panel.current?.contains(target) || trigger.current?.contains(target)) return;
      close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [anchor, close]);

  const toggle = useCallback((): void => {
    if (anchor !== null) {
      setAnchor(null);
      return;
    }
    const rect = trigger.current?.getBoundingClientRect();
    if (rect === undefined) return;
    setAnchor({
      right: window.innerWidth - rect.right,
      bottom: window.innerHeight - rect.top + PANEL_GAP
    });
  }, [anchor]);

  return (
    <span className="turnUsage">
      <button
        ref={trigger}
        type="button"
        className="turnUsagePill"
        aria-haspopup="dialog"
        aria-expanded={anchor !== null}
        onClick={toggle}
      >
        <UsageIcon />
        <span>用量 {formatTokens(usage.total)} tok</span>
      </button>
      {anchor === null
        ? null
        : createPortal(
            <div
              ref={panel}
              className="turnUsageCard appGlass"
              role="dialog"
              aria-label="本轮用量"
              style={anchor}
            >
              <div className="turnUsageHead">
                <span>本轮用量</span>
                <b>{usage.total.toLocaleString('zh-CN')}</b>
              </div>
              <div className="turnUsageRule" aria-hidden="true" />
              <dl className="turnUsageList">
                {hit === null ? null : (
                  <div className="turnUsageRow">
                    <dt>缓存命中</dt>
                    <dd>{hit.toFixed(1)}%</dd>
                  </div>
                )}
                {usage.modelRequests !== undefined && (
                  <UsageRow label="模型请求" value={usage.modelRequests} />
                )}
                {usage.toolCalls !== undefined && (
                  <UsageRow label="工具调用" value={usage.toolCalls} />
                )}
                <UsageRow label="未缓存输入" value={usage.input} />
                <UsageRow label="缓存读取" value={usage.cacheRead} />
                <UsageRow label="缓存写入" value={usage.cacheWrite} />
                <UsageRow
                  label="输出"
                  value={usage.output}
                  hint={
                    usage.reasoning
                      ? `（其中推理 ${usage.reasoning.toLocaleString('zh-CN')}）`
                      : undefined
                  }
                />
              </dl>
              {usage.estimatedCny !== undefined ? (
                <div
                  className="turnUsageCost"
                  title="仅主对话，按北京时间工作日估算，未扣节假日及优惠，以账单为准"
                >
                  预估 ¥{usage.estimatedCny.toFixed(4)}
                </div>
              ) : usage.cost > 0 ? (
                <div className="turnUsageCost">预估 USD {usage.cost.toFixed(4)}</div>
              ) : null}
            </div>,
            document.body
          )}
    </span>
  );
});
