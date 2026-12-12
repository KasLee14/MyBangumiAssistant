/**
 * 主界面外壳
 *
 * 职责：取数据并按槽位装配侧栏、会话区与浮层。
 * 边界：不含业务逻辑，动作来自操作层。
 */
import { MotionConfig } from 'motion/react';
import { useCallback, type ReactNode } from 'react';

import { Stage, UserBubble } from '../../../../components/conversation';
import {
  processToggled,
  selectDisplayedContent,
  selectHeroPhase,
  selectPacedTail,
  useActions,
  useAppDispatch,
  useAppSelector
} from '../../../../store';
import { ComposerSeat } from '../composer/ComposerSeat';
import { EvalDock } from '../eval/EvalDock';
import { Hero } from '../hero/Hero';
import { MeView } from '../me/MeView';
import { DialogStage } from '../overlays/DialogStage';
import { Toast } from '../overlays/Toast';
import { CollapseBubbles } from './CollapseBubbles';
import { LaunchFrame } from './LaunchFrame';
import { Sidebar } from './Sidebar';

/** 主界面外壳 */
export function Shell(): ReactNode {
  const actions = useActions();
  const dispatch = useAppDispatch();
  const items = useAppSelector(state => state.stream.items);
  const liveContent = useAppSelector(selectDisplayedContent);
  const liveThinking = useAppSelector(state => state.stream.liveThinking);
  const busy = useAppSelector(state => state.stream.busy);
  const status = useAppSelector(state => state.stream.status);
  const cancelling = useAppSelector(state => state.stream.cancelling);
  const startedAt = useAppSelector(state => state.stream.startedAt);
  const sessionId = useAppSelector(state => state.stream.sessionId);
  const pendingEcho = useAppSelector(state => state.stream.pendingEcho);
  const pacedTail = useAppSelector(selectPacedTail);
  const openMap = useAppSelector(state => state.ui.processOpen);
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const switching = useAppSelector(state => state.ui.switching);
  const heroPhase = useAppSelector(selectHeroPhase);
  const ready = useAppSelector(state => state.stream.ready);
  const meOpen = useAppSelector(state => state.me.open);

  const toggleProcess = useCallback(
    (key: string, open: boolean): void => {
      dispatch(processToggled(key, open));
    },
    [dispatch]
  );

  /** 直接发送一段文本：首屏示例与追问胶囊共用 */
  const sendNow = useCallback(
    (text: string): void => {
      if (!ready) {
        actions.notice('会话还在准备，请稍后再发送。');
        return;
      }
      if (switching) {
        actions.notice('正在切换会话，请稍后再发送。');
        return;
      }
      if (busy) {
        actions.notice('本轮尚未结束，结束后再发送。');
        return;
      }
      void actions.optimisticSend(text).catch(() => {
        /* 失败已提示 */
      });
    },
    [actions, ready, switching, busy]
  );

  return (
    <MotionConfig reducedMotion="user">
      <LaunchFrame collapsed={collapsed}>
        <Sidebar />
        <main className="appConversation">
          {meOpen ? (
            <MeView />
          ) : (
            <Stage
              items={items}
              liveContent={liveContent}
              liveThinking={liveThinking}
              busy={busy}
              status={status}
              cancelling={cancelling}
              startedAt={startedAt}
              sessionId={sessionId}
              pacedTail={pacedTail}
              loading={switching}
              openMap={openMap}
              onToggleProcess={toggleProcess}
              onToggleRow={toggleProcess}
              onSendSuggestion={sendNow}
              composer={<ComposerSeat />}
              hero={
                heroPhase ? (
                  <Hero
                    onPick={sendNow}
                    onOpenSettings={() => {
                      void actions.openSettings(null).catch(() => {
                        /* 失败已提示 */
                      });
                    }}
                  />
                ) : undefined
              }
              pendingEcho={
                pendingEcho === null ? undefined : (
                  <UserBubble key="pending-echo" text={pendingEcho.text} />
                )
              }
            />
          )}
        </main>
        <CollapseBubbles />
        <DialogStage />
        <EvalDock />
        <Toast />
      </LaunchFrame>
    </MotionConfig>
  );
}
