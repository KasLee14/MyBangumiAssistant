/**
 * 主界面外壳
 *
 * 职责：取数据并按槽位装配侧栏、会话区与浮层。
 * 边界：不含业务逻辑，动作来自操作层。
 */
import { useCallback, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { UserBubble } from '../../../../components/conversation/MessageParts';
import { ComposerSeat } from '../composer/ComposerSeat';
import { Hero } from '../hero/Hero';
import { Stage } from '../../../../components/conversation/Stage';
import { DialogStage } from '../overlays/DialogStage';
import { Toast } from '../overlays/Toast';
import { CollapseBubbles } from './CollapseBubbles';
import { Sidebar } from './Sidebar';
import { draftSet, processToggled } from '../../../../store/actions';
import { useActions, useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { selectDisplayedContent, selectHeroPhase, selectPacedTail } from '../../../../store/selectors';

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
  const reveal = useAppSelector(state => state.ui.reveal);
  const openMap = useAppSelector(state => state.ui.processOpen);
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const switching = useAppSelector(state => state.ui.switching);
  const heroPhase = useAppSelector(selectHeroPhase);

  const toggleProcess = useCallback((key: string, open: boolean): void => {
    dispatch(processToggled(key, open));
  }, [dispatch]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="appFrame" data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
        <Sidebar />
        <main className="appConversation">
          <Stage
            items={items}
            liveContent={liveContent}
            liveThinking={liveThinking}
            busy={busy}
            status={status}
            cancelling={cancelling}
            startedAt={startedAt}
            sessionId={sessionId}
            reveal={reveal}
            pacedTail={pacedTail}
            loading={switching}
            openMap={openMap}
            onToggleProcess={toggleProcess}
            onToggleRow={toggleProcess}
            onConfirm={actions.confirm}
            onReject={actions.reject}
            composer={<ComposerSeat />}
            hero={heroPhase
              ? (
                <Hero
                  onPick={text => { dispatch(draftSet(sessionId, text)); }}
                  onOpenSettings={() => { void actions.openSettings(null).catch(() => { /* 失败已提示 */ }); }}
                />
              )
              : undefined}
            pendingEcho={pendingEcho === null ? undefined : <UserBubble key="pending-echo" text={pendingEcho.text} />}
          />
        </main>
        <CollapseBubbles />
        <DialogStage />
        <Toast />
      </div>
    </MotionConfig>
  );
}
