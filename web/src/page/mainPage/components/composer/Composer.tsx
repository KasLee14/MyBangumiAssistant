/**
 * 输入卡
 *
 * 职责：渲染输入框、命令候选、发送停止按钮与过程胶囊。
 * 边界：不判断命令能否执行，执行在操作层。
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

import {
  draftRestored,
  draftSet,
  selectHeroPhase,
  useActions,
  useAppDispatch,
  useAppSelector
} from '../../../../store';
import { matchCommands } from '../../../../utils/commands';
import { rememberSendOrigin } from '../../../../utils/sendOrigin';
import { ActivityChip } from './ActivityChip';
import { PointerGlow } from './PointerGlow';
import { StatsDock } from './StatsDock';
import { ThinkingPicker } from './ThinkingPicker';

/** 发送按钮的形态 */
type SendMode = 'idle' | 'sending' | 'stop' | 'stopping';

/** 发送图标 */
function SendIcon(): ReactNode {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 2.2l4.6 4.6a.9.9 0 01-1.3 1.3L8.9 5.7V13a.9.9 0 11-1.8 0V5.7L4.7 8.1A.9.9 0 013.4 6.8z" />
    </svg>
  );
}

/** 停止图标 */
function StopIcon(): ReactNode {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="3" width="10" height="10" rx="3" />
    </svg>
  );
}

/** 提交中的转圈 */
function SendingIcon(): ReactNode {
  return (
    <span className="appSendSpin" aria-hidden="true">
      <i />
    </span>
  );
}

/** 输入卡 */
export function Composer({ prompts }: { prompts: ReactNode }): ReactNode {
  const actions = useActions();
  const dispatch = useAppDispatch();
  const sessionId = useAppSelector(state => state.stream.sessionId);
  const switching = useAppSelector(state => state.ui.switching);
  const connection = useAppSelector(state => state.stream.connection);
  const blocked = useAppSelector(state => state.ui.switching || !state.stream.ready);
  const offline = connection !== 'online';
  const busy = useAppSelector(state => state.stream.busy);
  const cancelling = useAppSelector(state => state.stream.cancelling);
  const tokenUsage = useAppSelector(state => state.stream.tokenUsage);
  const contextUsage = useAppSelector(state => state.stream.contextUsage);
  const commands = useAppSelector(state => state.catalog.commands);
  const problem = useAppSelector(state => state.ui.problem);
  const hero = useAppSelector(selectHeroPhase);

  const draft = useAppSelector(state => state.ui.drafts[sessionId] ?? '');
  const setDraft = (text: string): void => {
    dispatch(draftSet(sessionId, text));
  };
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState('');
  const [sending, setSending] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const suggestions = useMemo(
    () => (draft === dismissed ? [] : matchCommands(draft, commands)),
    [draft, dismissed, commands]
  );

  useEffect(() => {
    setIndex(0);
  }, [draft]);

  useEffect(() => {
    const node = area.current;
    if (!node || CSS.supports('field-sizing', 'content')) return;
    node.style.height = 'auto';
    node.style.height = `${Math.max(24, node.scrollHeight)}px`;
  }, [draft]);

  useEffect(() => {
    if (problem === null) return;
    const timer = setTimeout(() => {
      actions.dismissProblem();
    }, 4000);
    return () => clearTimeout(timer);
  }, [problem, actions]);

  /** 记下发送起点，供回显气泡做位移动画 */
  const markOrigin = (text: string, from?: DOMRect): void => {
    const node = area.current;
    if (node === null) return;
    const rect = from ?? node.getBoundingClientRect();
    const lineHeight = Number.parseFloat(getComputedStyle(node).lineHeight) || 24;
    rememberSendOrigin({
      sessionId,
      text,
      x: from === undefined ? rect.left + 1 : rect.left + 12,
      y: from === undefined ? rect.top + lineHeight / 2 : rect.top + rect.height / 2,
      clicked: from !== undefined
    });
  };

  const submit = (raw: string, from?: DOMRect): void => {
    const value = raw.trim();
    if (!value || sending || blocked) return;
    if (offline) {
      actions.notice('连接中断，正在重新连接；草稿已保留。');
      return;
    }
    if (busy) {
      actions.notice('本轮尚未结束，草稿已保留；结束后再发送。');
      return;
    }
    markOrigin(value, from);
    setSending(true);
    setDraft('');
    setDismissed('');
    area.current?.focus();
    void Promise.resolve(actions.optimisticSend(value))
      .catch(() => {
        dispatch(draftRestored(sessionId, value));
        requestAnimationFrame(() => {
          area.current?.focus();
          area.current?.classList.add('appComposerInputShake');
          window.setTimeout(() => area.current?.classList.remove('appComposerInputShake'), 520);
        });
      })
      .finally(() => setSending(false));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.nativeEvent.isComposing) return;
    const selected = suggestions[index];
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (selected) {
        submit(selected.value);
        return;
      }
      submit(draft);
      return;
    }
    if (selected && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      setIndex(current =>
        Math.max(0, Math.min(suggestions.length - 1, current + (event.key === 'ArrowUp' ? -1 : 1)))
      );
      return;
    }
    if (selected && event.key === 'Tab') {
      event.preventDefault();
      setDraft(selected.value);
      return;
    }
    if (event.key === 'Escape' && suggestions.length) {
      event.preventDefault();
      setDismissed(draft);
    }
  };

  const mode: SendMode = busy ? (cancelling ? 'stopping' : 'stop') : sending ? 'sending' : 'idle';
  const disabled =
    mode === 'stop' || mode === 'stopping'
      ? switching
      : !draft.trim() || blocked || offline || sending;

  return (
    <div className="appComposerStack">
      <ActivityChip />
      {prompts}
      <PointerGlow
        className="appGlow"
        glowRadius={26}
        intensity={0.7}
        coneSpread={22}
        fillOpacity={0.35}
      >
        <div className={`appComposerCard${hero ? ' appComposerHero' : ''}`} data-mode={mode}>
          {suggestions.length ? (
            <div className="appGlass appComposerPopup" role="listbox" aria-label="命令候选">
              <div className="appPopupSection">命令</div>
              {suggestions.map((command, position) => (
                <button
                  key={command.value}
                  type="button"
                  role="option"
                  aria-selected={position === index}
                  className="appPopupItem"
                  data-active={position === index}
                  onMouseEnter={() => setIndex(position)}
                  onClick={event => {
                    submit(command.value, event.currentTarget.getBoundingClientRect());
                  }}
                >
                  <span className="value">{command.label}</span>
                  <span className="hint">{command.hint}</span>
                </button>
              ))}
            </div>
          ) : null}
          <div className="appComposerScroll">
            <textarea
              ref={area}
              id="composer-input"
              name="input"
              className="appComposerInput"
              value={draft}
              rows={1}
              spellCheck={false}
              disabled={blocked}
              placeholder={
                busy
                  ? '本轮进行中；结束后可继续输入'
                  : offline
                    ? '连接中断，正在重新连接…'
                    : '今天看什么动画呢'
              }
              onChange={event => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
            />
          </div>
          <div className="appComposerRow">
            <div className="appComposerTools">
              {problem ? (
                <span className="appComposerProblem" role="alert">
                  {problem}
                </span>
              ) : null}
              <span className="appComposerHint">
                {mode === 'stopping'
                  ? '正在停止…'
                  : mode === 'stop'
                    ? '正在生成回答…'
                    : mode === 'sending'
                      ? '正在发送…'
                      : switching
                        ? '正在打开会话…'
                        : offline
                          ? '连接中断，正在重新连接…'
                          : draft.startsWith('/')
                            ? '↑↓ 选择 · Tab 补全 · Enter 执行'
                            : null}
              </span>
            </div>
            <div className="appComposerTrailing">
              <button
                type="button"
                className="appSendButton"
                data-mode={mode}
                disabled={disabled}
                aria-busy={mode === 'sending'}
                aria-label={mode === 'stop' || mode === 'stopping' ? '停止本轮' : '发送'}
                title={mode === 'stop' || mode === 'stopping' ? '停止本轮' : '发送'}
                onClick={() => {
                  if (mode === 'stop' || mode === 'stopping') {
                    actions.stopRound();
                    return;
                  }
                  if (mode === 'idle') submit(draft);
                }}
              >
                <span className="appSendIcon" data-icon="send">
                  <SendIcon />
                </span>
                <span className="appSendIcon" data-icon="stop">
                  <StopIcon />
                </span>
                <span className="appSendIcon" data-icon="sending">
                  <SendingIcon />
                </span>
              </button>
            </div>
          </div>
        </div>
      </PointerGlow>
      <div className="appComposerDock">
        <ThinkingPicker />
        <StatsDock tokenUsage={tokenUsage} contextUsage={contextUsage} countUp />
      </div>
    </div>
  );
}
