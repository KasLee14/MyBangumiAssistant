/**
 * 输入卡
 *
 * 职责：渲染输入框、命令候选与发送停止按钮。
 * 边界：不判断命令能否执行，执行在操作层。
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useActions, useAppSelector, useAppDispatch } from '../../../../store/hooks';
import { draftSet, draftRestored } from '../../../../store/actions';
import { selectHeroPhase } from '../../../../store/selectors';
import { matchCommands } from '../../../../utils/commands';
import { StatsDock } from './StatsDock';
import { ThinkingPicker } from './ThinkingPicker';
import { BorderGlow } from '../../../../components/motion/vendor/BorderGlow';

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

/** 输入卡 */
export function Composer(): ReactNode {
  const actions = useActions();
  const dispatch = useAppDispatch();
  const sessionId = useAppSelector(state => state.stream.sessionId);
  const unavailable = useAppSelector(state => state.ui.switching || !state.stream.ready || !state.stream.connected);
  const busy = useAppSelector(state => state.stream.busy);
  const cancelling = useAppSelector(state => state.stream.cancelling);
  const tokenUsage = useAppSelector(state => state.stream.tokenUsage);
  const contextUsage = useAppSelector(state => state.stream.contextUsage);
  const commands = useAppSelector(state => state.catalog.commands);
  const problem = useAppSelector(state => state.ui.problem);
  const hero = useAppSelector(selectHeroPhase);

  const draft = useAppSelector(state => state.ui.drafts[sessionId] ?? '');
  const setDraft = (text: string): void => { dispatch(draftSet(sessionId, text)); };
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState('');
  const [sending, setSending] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const suggestions = useMemo(() => (draft === dismissed ? [] : matchCommands(draft, commands)), [draft, dismissed, commands]);

  useEffect(() => { setIndex(0); }, [draft]);
  useEffect(() => {
    const node = area.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = `${Math.max(24, node.scrollHeight)}px`;
  }, [draft]);

  useEffect(() => {
    if (problem === null) return;
    const timer = setTimeout(() => { actions.dismissProblem(); }, 4000);
    return () => clearTimeout(timer);
  }, [problem, actions]);

  const submit = (raw: string): void => {
    const value = raw.trim();
    if (!value || sending || unavailable) return;
    if (busy) { actions.notice('本轮尚未结束，草稿已保留；结束后再发送。'); return; }
    if (value.startsWith('/') && !value.includes('\n')) {
      const name = value.split(/\s/, 1)[0]!;
      const local = commands.find(command => command.value === name && command.action !== undefined);
      if (local && local.value === value) { actions.localCommand(local); setDraft(''); return; }
    }
    setSending(true);
    setDraft('');
    setDismissed('');
    void Promise.resolve(actions.optimisticSend(value))
      .catch(() => { dispatch(draftRestored(sessionId, value)); })
      .finally(() => setSending(false));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    const selected = suggestions[index];
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (selected) { submit(selected.value); return; }
      submit(draft);
      return;
    }
    if (selected && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      setIndex(current => Math.max(0, Math.min(suggestions.length - 1, current + (event.key === 'ArrowUp' ? -1 : 1))));
      return;
    }
    if (selected && event.key === 'Tab') { event.preventDefault(); setDraft(selected.value); return; }
    if (event.key === 'Escape' && suggestions.length) { event.preventDefault(); setDismissed(draft); }
  };

  return (
    <div className="appComposerStack">
      <BorderGlow
        className="appGlow"
        borderRadius={20}
        glowRadius={26}
        glowIntensity={.7}
        edgeSensitivity={30}
        coneSpread={22}
        fillOpacity={.35}
        animated={false}
      >
        <div className={`appComposerCard${hero ? ' appComposerHero' : ''}`}>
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
                  onClick={() => submit(command.value)}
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
              disabled={unavailable}
              placeholder={busy ? '本轮进行中；结束后可继续输入' : '输入作品名或问题，/ 查看命令，Shift+Enter 换行'}
              onChange={event => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
            />
          </div>
          <div className="appComposerRow">
            <div className="appComposerTools">
              {problem ? <span className="appComposerProblem" role="alert">{problem}</span> : null}
              <span className="appComposerHint">
                {busy
                  ? (cancelling ? '正在停止…' : 'Esc 停止本轮')
                  : sending ? '正在提交…'
                    : draft.startsWith('/') ? '↑↓ 选择 · Tab 补全 · Enter 执行' : 'Enter 发送 · Shift+Enter 换行'}
              </span>
            </div>
            <div className="appComposerTrailing">
              {busy ? (
                <button type="button" className="appSendButton" disabled={unavailable} onClick={actions.stopRound} aria-label="停止本轮" title="停止本轮">
                  <StopIcon />
                </button>
              ) : (
                <button type="button" className="appSendButton" disabled={!draft.trim() || unavailable || sending} onClick={() => submit(draft)} aria-label="发送" title="发送">
                  <SendIcon />
                </button>
              )}
            </div>
          </div>
        </div>
      </BorderGlow>
      <div className="appComposerDock">
        <ThinkingPicker />
        <StatsDock tokenUsage={tokenUsage} contextUsage={contextUsage} countUp />
      </div>
    </div>
  );
}
