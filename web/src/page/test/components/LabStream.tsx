/**
 * 实验室聊天流外壳
 *
 * 职责：渲染预览区与底部输入卡的共用外壳。
 * 边界：只做布局与预览占位，不解释预览内容。
 */
import { Composer } from '@noir/ui';
import { useState, type ReactNode } from 'react';

/** 预览钩子：组件工作台或模板工作台 */
export type LabStreamHook = 'none' | 'lab' | 'template';

/** 聊天流外壳入参 */
export interface LabStreamProps {
  /** 预览钩子 */
  readonly hook?: LabStreamHook | undefined;
  /** 预览内容 */
  readonly children: ReactNode;
}

/** 实验室聊天流外壳 */
export function LabStream({ hook = 'none', children }: LabStreamProps): ReactNode {
  const [draft, setDraft] = useState('');
  return (
    <div className="appStage testChat">
      <div className="appStageScroll">
        <div className="appStageFlow">
          <div className="appStageColumn">
            <div className="testChatTurn">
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
          <Composer
            previewOnly
            value={draft}
            onValueChange={setDraft}
            onSend={() => undefined}
            placeholder="输入作品名或问题，/ 查看命令"
          />
          <span className="appComposerHint">仅预览，不会发送</span>
        </div>
      </div>
    </div>
  );
}
