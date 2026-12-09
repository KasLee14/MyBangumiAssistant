/**
 * 实验室聊天流外壳
 *
 * 职责：渲染标题、预览区与底部输入卡的共用外壳。
 * 边界：只做布局与预览占位，不解释预览内容。
 */
import { useState, type ReactNode } from 'react';

/** 发送图标 */
function SendIcon(): ReactNode {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 2.2l4.6 4.6a.9.9 0 01-1.3 1.3L8.9 5.7V13a.9.9 0 11-1.8 0V5.7L4.7 8.1A.9.9 0 013.4 6.8z" />
    </svg>
  );
}

/** 预览钩子：组件工作台或模板工作台 */
export type LabStreamHook = 'none' | 'lab' | 'template';

/** 聊天流外壳入参 */
export interface LabStreamProps {
  /** 标题 */
  readonly title: string;
  /** 标识 */
  readonly id: string;
  /** 状态或说明 */
  readonly note?: string | null | undefined;
  /** 预览钩子 */
  readonly hook?: LabStreamHook | undefined;
  /** 预览内容 */
  readonly children: ReactNode;
}

/** 实验室聊天流外壳 */
export function LabStream({ title, id, note, hook = 'none', children }: LabStreamProps): ReactNode {
  const [draft, setDraft] = useState('');
  return (
    <div className="appStage testChat">
      <div className="appStageScroll">
        <div className="appStageFlow">
          <div className="appStageColumn">
            <div className="testChatTurn">
              <div className="testChatMeta">
                <span className="testChatTitle">{title}</span>
                <span className="testChatKind">{id}</span>
                {note === null || note === undefined ? null : (
                  <span className="testChatState">{note}</span>
                )}
              </div>
              <div
                className="testChatBody"
                data-lab-preview={hook === 'lab' ? '' : undefined}
                data-template-preview={hook === 'template' ? '' : undefined}
              >
                {children}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="appSeat testSeat">
        <div className="appComposerStack">
          <div className="appComposerCard testComposerCard">
            <div className="appComposerScroll">
              <textarea
                className="appComposerInput"
                value={draft}
                onChange={event => {
                  setDraft(event.target.value);
                }}
                placeholder="输入作品名或问题，/ 查看命令"
                rows={1}
                spellCheck={false}
              />
            </div>
            <div className="appComposerRow">
              <span className="appComposerHint">仅预览，不会发送</span>
              <button type="button" className="appSendButton" title="仅预览">
                <SendIcon />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
