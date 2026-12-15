/**
 * 收起态气泡入口
 *
 * 职责：侧栏收起后提供展开与新会话两个入口。
 * 边界：不参与布局栅格，绝对定位在框架上。
 */
import type { ReactNode } from 'react';

import { PanelIcon } from '../../../../components/icons/PanelIcon';
import { useActions, useAppSelector } from '../../../../store';
import { EditIcon } from './icons';

/** 收起态气泡入口 */
export function CollapseBubbles(): ReactNode {
  const actions = useActions();
  const collapsed = useAppSelector(state => state.ui.collapsed);
  return (
    <div className="appCollapseBubbles appHomeBubbles" inert={!collapsed}>
      <button
        type="button"
        className="appCollapseBubble"
        data-tip="展开侧栏"
        title="展开侧栏"
        aria-label="展开侧栏"
        onClick={actions.toggleSidebar}
      >
        <PanelIcon variant="sidebar" />
      </button>
      <button
        type="button"
        className="appCollapseBubble appCollapseBubbleAccent"
        data-tip="开启新对话"
        title="开启新对话"
        aria-label="开启新对话"
        onClick={() => {
          actions.closeMe();
          void actions.newSession().catch(() => {
            /* 失败已提示 */
          });
        }}
      >
        <EditIcon />
      </button>
    </div>
  );
}
