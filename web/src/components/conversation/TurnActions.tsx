/**
 * 轮尾操作行
 *
 * 职责：提供复制本轮回答与查看用量的入口。
 * 边界：不修改会话内容，只读条目。
 */
import { memo, useCallback, useRef, useState, type ReactNode } from 'react';
import type { TurnUsageView } from '../../types/protocol';
import type { TurnGroup } from '../../types/turns';

/** 取最后一个助手条目的纯文本 */
function assistantPlainText(turn: TurnGroup): string {
  for (let index = turn.body.length - 1; index >= 0; index -= 1) {
    const item = turn.body[index];
    if (item === undefined || item.kind !== 'assistant') continue;
    const text = item.content
      .filter((block): block is Extract<typeof block, { type: 'text' }> => block.type === 'text')
      .map(block => block.text)
      .join('')
      .trim();
    if (text) return text;
  }
  return '';
}

/** 格式化 token 读数 */
function formatTokens(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(value);
}

/** 用量明细行 */
function UsageRow({ label, value, hint }: { label: string; value: number; hint?: string | undefined }): ReactNode {
  if (value <= 0) return null;
  return (
    <div className="usageRow">
      <dt>{label}</dt>
      <dd>
        {value.toLocaleString('zh-CN')}
        {hint ? <span className="usageHint">{hint}</span> : null}
      </dd>
    </div>
  );
}

/** 用量面板 */
function UsagePanel({ usage }: { usage: TurnUsageView }): ReactNode {
  return (
    <div className="usagePanel appGlass" role="dialog" aria-label="本轮用量">
      <dl className="usageList">
        <UsageRow label="未缓存输入" value={usage.input} />
        <UsageRow label="缓存读取" value={usage.cacheRead} />
        <UsageRow label="缓存写入" value={usage.cacheWrite} />
        <UsageRow label="输出" value={usage.output} hint={usage.reasoning ? `（其中推理 ${usage.reasoning.toLocaleString('zh-CN')}）` : undefined} />
        <UsageRow label="合计" value={usage.total} />
      </dl>
      {usage.cost > 0 ? <div className="usageCost">费用 {usage.cost.toFixed(4)}</div> : null}
    </div>
  );
}

/** 轮尾操作行 */
export const TurnActions = memo(function TurnActions({ turn }: { turn: TurnGroup }): ReactNode {
  const [copied, setCopied] = useState(false);
  const [usageOpen, setUsageOpen] = useState(false);
  const timer = useRef(0);
  const text = assistantPlainText(turn);
  const usage = turn.meta?.usage;

  const copy = useCallback((): void => {
    if (!text) return;
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1000);
    }).catch(() => undefined);
  }, [text]);

  if (!text && usage === undefined) return null;
  return (
    <div className="turnActions" data-actions-reveal={text ? 'always' : 'hover'}>
      {text ? (
        <button type="button" className="turnAction" onClick={copy} aria-label="复制本轮回答">
          {copied ? '已复制' : '复制'}
        </button>
      ) : null}
      {usage !== undefined ? (
        <div className="turnUsage">
          <button
            type="button"
            className="turnAction"
            aria-expanded={usageOpen}
            onClick={() => setUsageOpen(open => !open)}
          >
            用量 {formatTokens(usage.total)}
          </button>
          {usageOpen ? <UsagePanel usage={usage} /> : null}
        </div>
      ) : null}
    </div>
  );
});
