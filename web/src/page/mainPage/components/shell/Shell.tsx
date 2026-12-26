/**
 * 主界面外壳
 *
 * 职责：取数据并按槽位装配侧栏、会话区与浮层。
 * 边界：不含业务逻辑，动作来自操作层。
 */
import { MotionConfig } from 'motion/react';
import { useCallback, type ReactNode } from 'react';

import { RecoveryRow, Stage, UserBubble } from '../../../../components/conversation';
import { onDemand } from '../../../../components/onDemand';
import {
  draftSet,
  processToggled,
  selectDisplayedContent,
  selectHeroPhase,
  selectPacedTail,
  selectSendFailure,
  selectSwitchFailure,
  useActions,
  useAppDispatch,
  useAppSelector
} from '../../../../store';
import { ComposerSeat } from '../composer/ComposerSeat';
import { PromptPicker } from '../composer/PromptPicker';
import { Hero } from '../hero/Hero';
import { DialogStage } from '../overlays/DialogStage';
import { Toast } from '../overlays/Toast';
import { CollapseBubbles } from './CollapseBubbles';
import { LaunchFrame } from './LaunchFrame';
import { Sidebar } from './Sidebar';

import '../../styles/nine.css';

/** 打开个人主页时加载海报墙、下载与订阅 */
const MeView = onDemand(
  async () => (await import('../me/MeView')).MeView,
  <div className="appStageLoading" role="status">
    正在打开我的 Bangumi…
  </div>
);

/** 独立工具入口 */
const NineTools = onDemand(async () => (await import('../nine/NineTools')).NineTools);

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
  const settledEcho = useAppSelector(state => state.stream.settledEcho);
  const pacedTail = useAppSelector(selectPacedTail);
  const openMap = useAppSelector(state => state.ui.processOpen);
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const switching = useAppSelector(state => state.ui.switching);
  const heroPhase = useAppSelector(selectHeroPhase);
  const tools = useAppSelector(state => state.me.tools);
  const ready = useAppSelector(state => state.stream.ready);
  const meOpen = useAppSelector(state => state.me.open);
  const sendFailure = useAppSelector(selectSendFailure);
  const switchFailure = useAppSelector(selectSwitchFailure);
  const connection = useAppSelector(state => state.stream.connection);
  const streamFailure = useAppSelector(state => state.stream.failure);

  const toggleProcess = useCallback(
    (key: string, open: boolean): void => {
      dispatch(processToggled(key, open));
    },
    [dispatch]
  );

  /** 直接发送一段文本：推荐问题与追问共用 */
  const sendNow = useCallback(
    (text: string): Promise<void> => {
      if (!ready) {
        actions.notice('会话还在准备，请稍后再发送。');
        return Promise.resolve();
      }
      if (switching) {
        actions.notice('正在切换会话，请稍后再发送。');
        return Promise.resolve();
      }
      if (busy) {
        actions.notice('本轮尚未结束，结束后再发送。');
        return Promise.resolve();
      }
      return actions.optimisticSend(text).catch(() => {
        /* 失败已提示 */
      });
    },
    [actions, ready, switching, busy]
  );

  /** 追问胶囊与重试入口的发送回调 */
  const sendFromChip = useCallback(
    (text: string): void => {
      void sendNow(text);
    },
    [sendNow]
  );

  /** 把原问题放回输入框，等用户改完再发 */
  const editQuestion = useCallback(
    (text: string): void => {
      dispatch(draftSet(sessionId, text));
      requestAnimationFrame(() => {
        document.getElementById('composer-input')?.focus();
      });
    },
    [dispatch, sessionId]
  );

  const retrySwitch = useCallback((): void => {
    if (switchFailure === null) return;
    actions.dismissSwitchFailure();
    if (switchFailure.session === null) {
      void actions.newSession().catch(() => {
        /* 失败会再次提示 */
      });
      return;
    }
    void actions.resumeSession(switchFailure.session).catch(() => {
      /* 失败会再次提示 */
    });
  }, [actions, switchFailure]);

  const retrySend = useCallback((): void => {
    if (sendFailure === null) return;
    actions.dismissSendFailure();
    void sendNow(sendFailure.text);
  }, [actions, sendFailure, sendNow]);

  const recovery =
    switchFailure !== null ? (
      <RecoveryRow
        text={switchFailure.message}
        tone="error"
        actionLabel="重试"
        onAction={retrySwitch}
        busy={switching}
      />
    ) : sendFailure !== null && sendFailure.sessionId === sessionId ? (
      <RecoveryRow
        text={sendFailure.message}
        tone="error"
        actionLabel="重新发送"
        onAction={retrySend}
        busy={busy}
      />
    ) : streamFailure !== null || connection === 'offline' || connection === 'retrying' ? (
      <RecoveryRow
        text={
          streamFailure ??
          (connection === 'retrying'
            ? '连接中断，正在重新连接…'
            : '连接已断开，草稿与已有消息已保留。')
        }
        tone="error"
        actionLabel="重新连接"
        onAction={actions.reconnect}
        busy={switching}
      />
    ) : null;

  return (
    <MotionConfig reducedMotion="user">
      <LaunchFrame collapsed={collapsed}>
        <Sidebar />
        <main className="appConversation">
          {tools ? (
            <NineTools />
          ) : meOpen ? (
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
              settledEcho={settledEcho}
              loading={!ready && items.length === 0}
              switching={switching}
              openMap={openMap}
              onToggleProcess={toggleProcess}
              onToggleRow={toggleProcess}
              onSendSuggestion={sendFromChip}
              onRetry={sendFromChip}
              onEdit={editQuestion}
              recovery={recovery}

              composer={
                <ComposerSeat
                  prompts={
                    heroPhase ? (
                      <PromptPicker
                        onSend={sendNow}
                        disabled={!ready || switching || busy || connection !== 'online'}
                      />
                    ) : null
                  }
                />
              }
              hero={
                heroPhase ? (
                  <Hero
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
                  <UserBubble
                    key="pending-echo"
                    text={pendingEcho.text}
                    sessionId={pendingEcho.sessionId}
                    sendId={pendingEcho.sendId ?? undefined}
                  />
                )
              }
            />
          )}
        </main>
        <CollapseBubbles />
        <DialogStage />
        <Toast />
      </LaunchFrame>
    </MotionConfig>
  );
}
