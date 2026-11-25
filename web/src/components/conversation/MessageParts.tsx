/**
 * 会话流原子行
 *
 * 职责：提供气泡、提示、错误与会话头四种行。
 * 边界：不读 store，数据由 props 传入。
 */
import { memo, type ReactNode } from 'react';

/** 用户消息气泡 */
export const UserBubble = memo(function UserBubble({ text }: { text: string }): ReactNode {
  return (
    <div className="userRow">
      <div className="userStack">
        <div className="bubble">{text}</div>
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
