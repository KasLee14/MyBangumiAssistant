/**
 * 过程胶囊
 *
 * 职责：在输入框上方显示当前处理阶段，并可展开过程。
 * 边界：只读会话状态，不改本轮内容。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { processToggled, useAppDispatch, useAppSelector } from '../../../../store';
import { turnProcessKey } from '../../../../utils/process';
import { turnOutcome } from '../../../../utils/turnOutcome';
import { projectTurns } from '../../../../utils/turns';
import { activityOf, type ActivityStage } from '../../utils/activity';

/** 完成态停留时长 */
const DONE_MS = 1900;
/** 停止与部分结果停留时长 */
const SETTLED_MS = 3300;
/** 文案切换的旧文案保留时长 */
const SWAP_MS = 210;

/** 三条动态线条 */
function WaveMark(): ReactNode {
  return (
    <span className="appActivityWave" aria-hidden="true">
      <b />
      <b />
      <b />
    </span>
  );
}

/** 完成对勾 */
function CheckMark(): ReactNode {
  return (
    <svg className="appActivityCheck" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.2l3.3 3.4L13 4.6" />
    </svg>
  );
}

/** 展开箭头 */
function ChipArrow(): ReactNode {
  return (
    <svg className="appActivityArrow" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 10l4-4 4 4" />
    </svg>
  );
}

/** 过程胶囊 */
export function ActivityChip(): ReactNode {
  const dispatch = useAppDispatch();
  const sessionId = useAppSelector(state => state.stream.sessionId);
  const items = useAppSelector(state => state.stream.items);
  const busy = useAppSelector(state => state.stream.busy);
  const cancelling = useAppSelector(state => state.stream.cancelling);
  const displayed = useAppSelector(state => state.stream.displayedContent);
  const live = useAppSelector(state => state.stream.liveContent);
  const thinking = useAppSelector(state => state.stream.liveThinking);
  const pending = useAppSelector(state => state.stream.pendingEcho);
  const sendFailure = useAppSelector(state => state.ui.sendFailure);
  const openMap = useAppSelector(state => state.ui.processOpen);

  const turns = useMemo(() => projectTurns(items), [items]);
  const last = turns[turns.length - 1] ?? null;
  const outcome = useMemo(() => (last === null ? null : turnOutcome(last)), [last]);
  const sending = pending !== null;
  const tail = !busy && displayed.length > 0 && live.length === 0;
  /** 停止与出错立即给结论，不再等剩余正文播完 */
  const interrupted =
    outcome !== null &&
    (outcome.kind === 'aborted' ||
      outcome.kind === 'error' ||
      outcome.kind === 'partial' ||
      outcome.kind === 'empty');
  const tailHold = tail && !interrupted;
  const tools = last?.process ?? [];
  const toolItems = tools.filter(item => item.kind === 'tool');
  const stage: ActivityStage = activityOf({
    busy: busy || tailHold,
    cancelling,
    streaming: displayed.length > 0,
    thinking: thinking !== '',
    tools: toolItems,
    outcome: tailHold ? null : outcome
  });
  const failed = sendFailure !== null && sendFailure.sessionId === sessionId;

  const [armed, setArmed] = useState(busy);
  const [hiddenKey, setHiddenKey] = useState<string | null>(null);
  const runKey =
    last === null ? `${sessionId}:start` : `${sessionId}:${last.id}:${outcome?.kind ?? 'open'}`;
  const settled = !busy && !sending && !tailHold && outcome !== null && outcome.kind !== 'open';

  useEffect(() => {
    if (busy || sending) setArmed(true);
  }, [busy, sending]);

  const settleKind = outcome?.kind ?? null;
  useEffect(() => {
    if (!settled || !armed) return;
    if (settleKind !== 'completed' && settleKind !== 'aborted' && settleKind !== 'partial') return;
    const timer = window.setTimeout(
      () => {
        setHiddenKey(runKey);
        setArmed(false);
      },
      settleKind === 'completed' ? DONE_MS : SETTLED_MS
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [settled, armed, settleKind, runKey]);

  const expandable = !sending && (tools.length > 0 || thinking !== '');
  const processKey = last === null ? '' : turnProcessKey(sessionId, last.turn);
  const expanded = expandable && openMap[processKey] === true;

  const visible = failed
    ? true
    : busy || sending || tailHold
      ? true
      : settled && armed && hiddenKey !== runKey && stage.label !== '';

  const label = failed ? '消息未送达' : sending && !busy ? '正在发送' : stage.label;
  const tone = failed ? 'error' : sending && !busy ? '' : stage.tone;

  const [previous, setPrevious] = useState('');
  const shownLabel = useRef(label);
  const chip = useRef<HTMLButtonElement>(null);
  const width = useRef(0);
  const resize = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const prior = shownLabel.current;
    shownLabel.current = label;
    if (!visible || prior === label) {
      setPrevious('');
      return;
    }
    setPrevious(prior);
    const timer = window.setTimeout(() => setPrevious(''), SWAP_MS);
    return () => window.clearTimeout(timer);
  }, [label, visible]);

  useLayoutEffect(() => {
    const node = chip.current;
    if (node === null) return;
    const running = resize.current;
    const from =
      running?.playState === 'running' ? parseFloat(getComputedStyle(node).width) : width.current;
    running?.cancel();
    resize.current = null;
    width.current = visible ? parseFloat(getComputedStyle(node).width) : 0;
    if (
      !visible ||
      !from ||
      Math.abs(from - width.current) < 0.5 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    resize.current = node.animate([{ width: `${from}px` }, { width: `${width.current}px` }], {
      duration: 270,
      easing: 'cubic-bezier(0.32, 0, 0.18, 1)'
    });
  }, [label, expandable, visible]);

  const openDetail = (): void => {
    if (!expandable || last === null) return;
    dispatch(processToggled(processKey, !expanded));
    if (expanded) return;
    requestAnimationFrame(() => {
      document.getElementById(`turn-${last.id}`)?.scrollIntoView({ block: 'nearest' });
    });
  };

  return (
    <button
      ref={chip}
      type="button"
      className="appActivityChip"
      data-state={tone}
      data-detail={expandable ? 'true' : 'false'}
      data-open={visible ? 'true' : 'false'}
      aria-expanded={expandable ? expanded : undefined}
      aria-disabled={expandable ? undefined : true}
      aria-label={label}
      aria-hidden={!visible}
      tabIndex={visible && expandable ? 0 : -1}
      onClick={openDetail}
    >
      <span className="appActivityMark" aria-hidden="true">
        <WaveMark />
        <CheckMark />
        <span className="appActivityGlyph" />
      </span>
      <span className="appActivityText">
        {previous === '' ? null : (
          <span className="appActivityLabel appActivityLabelOut" aria-hidden="true">
            {previous}
          </span>
        )}
        <span key={label} className="appActivityLabel appActivityLabelIn">
          {label}
        </span>
      </span>
      {expandable ? <ChipArrow /> : null}
      <span className="visuallyHidden" role="status" aria-live="polite">
        {label}
      </span>
    </button>
  );
}
