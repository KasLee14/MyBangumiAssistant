/**
 * 收起态气泡入口
 *
 * 职责：侧栏收起后提供展开与新会话两个入口。
 * 边界：不参与布局栅格，绝对定位在框架上。
 */
import type { ReactNode } from 'react';

import { PanelIcon } from '../../../../components/icons/PanelIcon';
import { useActions } from '../../../../store';
import { EditIcon } from './icons';

/** 收起态气泡入口 */
export function CollapseBubbles(): ReactNode {
  const actions = useActions();
  return (
    <div className="appCollapseBubbles">
      <button
        type="button"
        className="appCollapseBubble"
        title="展开侧栏"
        onClick={actions.toggleSidebar}
      >
        <PanelIcon />
        <span className="appCollapseText">展开</span>
      </button>
      <button
        type="button"
        className="appCollapseBubble appCollapseBubbleAccent"
        title="新建会话"
        onClick={() => {
          void actions.newSession().catch(() => {
            /* 失败已提示 */
          });
        }}
      >
        <EditIcon />
        <span className="appCollapseText">新对话</span>
      </button>
    </div>
  );
}
