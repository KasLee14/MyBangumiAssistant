/**
 * 会话流原子行
 *
 * 职责：提供气泡、提示、错误与会话头四种行。
 * 边界：不读 store，数据由 props 传入。
 */
import { memo, useLayoutEffect, useRef, type ReactNode } from 'react';

import { takeSendOrigin } from '../../utils/sendOrigin';

/** 用户消息气泡 */
export const UserBubble = memo(function UserBubble({
  text,
  sessionId
}: {
  /** 气泡正文 */
  text: string;
  /** 所属会话；省略时不做起点动画 */
  sessionId?: string;
}): ReactNode {
  const bubble = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = bubble.current;
    if (node === null || sessionId === undefined) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const origin = takeSendOrigin(text, sessionId);
    if (origin === null) return;
    const box = node.getBoundingClientRect();
    const dx = origin.x - box.left;
    const dy = origin.y - box.top;
    const far = Math.abs(dy) > 260 || Math.abs(dx) > window.innerWidth * 0.7;
    const x = origin.clicked && !far ? dx : Math.max(-90, Math.min(60, dx * 0.4));
    const y = origin.clicked && !far ? dy : Math.min(26, Math.max(-16, dy * 0.4));
    node.animate(
      [
        {
          transformOrigin: 'left center',
          transform: `translate(${x}px, ${y}px) scale(.96)`,
          opacity: origin.clicked && !far ? 0.82 : 0.14,
          borderRadius: '22px',
          backgroundColor: '#ffffff',
          borderColor: '#eee4e6'
        },
        {
          transformOrigin: 'left center',
          transform: 'translate(0, 0) scale(1)',
          opacity: 1,
          offset: 1
        }
      ],
      {
        duration: origin.clicked ? 340 : 300,
        easing: 'cubic-bezier(0.23, 0.68, 0.25, 1)',
        fill: 'backwards'
      }
    );
  }, [text, sessionId]);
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
