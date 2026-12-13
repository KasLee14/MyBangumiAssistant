/**
 * 会话流原子行
 *
 * 职责：提供气泡、提示、错误与会话头四种行。
 * 边界：不读 store，数据由 props 传入。
 */
import { memo, useLayoutEffect, useRef, type ReactNode } from 'react';

import { dropSendOrigin, takeSendOrigin } from '../../utils/sendOrigin';
import { retargetSendFlight, startSendFlight } from './sendFlight';

/** 用户消息气泡 */
export const UserBubble = memo(function UserBubble({
  text,
  sessionId,
  sendId
}: {
  /** 气泡正文 */
  text: string;
  /** 所属会话；省略时不做起点动画 */
  sessionId?: string;
  /** 本次发送序号；与起点一同决定是否飞入 */
  sendId?: number | undefined;
}): ReactNode {
  const bubble = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = bubble.current;
    if (node === null || sessionId === undefined || sendId === undefined) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dropSendOrigin(sendId);
      return;
    }
    const origin = takeSendOrigin(sendId);
    if (origin === null) {
      retargetSendFlight(sendId, node);
      return;
    }
    startSendFlight(origin, node);
  }, [sendId, sessionId]);
  return (
    <div className="userRow">
      <div className="userStack">
        <div className="bubble" ref={bubble}>
          {text}
        </div>
      </div>
    </div>
  );
});

/** 普通提示行 */
export const NoticeRow = memo(function NoticeRow({ text }: { text: string }): ReactNode {
  return <div className="noticeRow">{text}</div>;
});

/** 错误行 */
export const ErrorRow = memo(function ErrorRow({ text }: { text: string }): ReactNode {
  return (
    <div className="errorRow" role="status">
      <span className="stateDot" data-state="error" aria-hidden="true" />
      <span className="errorText">{text}</span>
    </div>
  );
});

/** 会话头横幅 */
export const SessionBanner = memo(function SessionBanner({ text }: { text: string }): ReactNode {
  return <div className="sessionBanner">{text}</div>;
});
