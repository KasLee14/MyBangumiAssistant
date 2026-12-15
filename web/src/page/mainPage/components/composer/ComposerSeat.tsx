/**
 * 输入区座位
 *
 * 职责：把输入卡放进底部座位，切换会话时重建。
 * 边界：不渲染卡片内部，卡片自带内容。
 */
import type { ReactNode } from 'react';

import { useAppSelector } from '../../../../store';
import { Composer } from './Composer';

/** 输入区座位 */
export function ComposerSeat({ prompts }: { prompts: ReactNode }): ReactNode {
  const sessionId = useAppSelector(state => state.stream.sessionId);

  return (
    <div className="appSeat">
      <Composer key={sessionId} prompts={prompts} />
    </div>
  );
}
