/**
 * 组件测试台预览
 *
 * 职责：在主界面同款聊天流里渲染当前种类的组件预览，底部带输入卡。
 * 边界：只读载荷与边界状态，不取数、不发送。
 */
import { useState, type ReactNode } from 'react';

import { LAB_CASES } from '../constants/labViews';
import type { LabCase, LabView } from '../types/lab';
import { LabPreview } from './lab/LabPreview';

/** 发送图标 */
function SendIcon(): ReactNode {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 2.2l4.6 4.6a.9.9 0 01-1.3 1.3L8.9 5.7V13a.9.9 0 11-1.8 0V5.7L4.7 8.1A.9.9 0 013.4 6.8z" />
    </svg>
  );
}

/** 组件测试台预览入参 */
export interface LabWorkbenchProps {
  /** 当前条目 */
  readonly view: LabView;
  /** 当前载荷 */
  readonly payload: unknown;
  /** 边界状态 */
  readonly state: LabCase;
}

/** 组件测试台预览 */
export function LabWorkbench({ view, payload, state }: LabWorkbenchProps): ReactNode {
  const stateLabel = LAB_CASES.find(option => option.key === state)?.label ?? '正常';
  const [draft, setDraft] = useState('');
  return (
    <div className="appStage testChat">
      <div className="appStageScroll">
        <div className="appStageFlow">
          <div className="appStageColumn">
            <div className="testChatTurn">
              <div className="testChatMeta">
                <span className="testChatTitle">{view.name}</span>
                <span className="testChatKind">{view.kind}</span>
                <span className="testChatState">{stateLabel}</span>
              </div>
              <div className="testChatBody" data-lab-preview="">
                <LabPreview view={view} payload={payload} state={state} />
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
