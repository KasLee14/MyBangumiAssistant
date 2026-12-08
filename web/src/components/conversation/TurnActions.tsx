/**
 * 轮尾操作行
 *
 * 职责：提供复制、用量、结束时刻与追问推荐胶囊。
 * 边界：不修改会话内容，只读条目。
 */
import { memo, useCallback, useRef, useState, type ReactNode } from 'react';

import type { TurnGroup } from '../../types/turns';
import { formatClock } from '../../utils/clock';
import { CheckIcon, CopyIcon } from './ActionIcons';
import { TurnUsage } from './TurnUsage';

/** 复制成功提示时长 */
const COPIED_MS = 1000;

/** 取最后一个助手条目的纯文本 */
function assistantPlainText(turn: TurnGroup): string {
  for (let index = turn.body.length - 1; index >= 0; index -= 1) {
    const item = turn.body[index];
    if (item?.kind !== 'assistant') continue;
    const text = item.content
      .filter((block): block is Extract<typeof block, { type: 'text' }> => block.type === 'text')
      .map(block => block.text)
      .join('')
      .trim();
    if (text) return text;
  }
  return '';
}

/** 轮尾操作行 */
export const TurnActions = memo(function TurnActions({
  turn,
  onSendSuggestion
}: {
  turn: TurnGroup;
  /** 点击追问胶囊时直接发送 */
  onSendSuggestion?: ((text: string) => void) | undefined;
}): ReactNode {
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const timer = useRef(0);
  const text = assistantPlainText(turn);
  const usage = turn.meta?.usage;
  const clock = formatClock(turn.meta?.endedAt ?? 0);
  const suggestions = onSendSuggestion === undefined ? [] : (turn.meta?.suggestions ?? []);

  const copy = useCallback((): void => {
    if (!text) return;
    void navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopied(true);
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          setCopied(false);
        }, COPIED_MS);
      })
      .catch(() => undefined);
  }, [text]);

  if (!text && usage === undefined) return null;
  return (
    <>
      <div className="turnFoot" data-align="left">
        {text ? (
          <button
            type="button"
            className="turnFootIcon"
            aria-label={copied ? '已复制' : '复制回答'}
            onClick={copy}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </button>
        ) : null}
        <span className="turnFootMeta">
          {usage === undefined ? null : <TurnUsage usage={usage} />}
          {clock ? <span className="turnFootTime">{clock}</span> : null}
        </span>
      </div>
      {suggestions.length === 0 ? null : (
        <div className="turnSuggest" role="group" aria-label="继续追问">
          {suggestions.map(suggestion => (
            <button
              key={suggestion}
              type="button"
              className="appGlass turnSuggestItem"
              disabled={sending}
              onClick={() => {
                setSending(true);
                onSendSuggestion?.(suggestion);
              }}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </>
  );
});
