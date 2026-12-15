/**
 * 未命中页
 *
 * 职责：展示未匹配的地址并给出回主界面入口。
 * 边界：不做静默重定向，那会掩盖打错的地址。
 */
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { PATH } from '../constants/paths';

/** 未命中页 */
export function NotFoundPage(): ReactNode {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <div className="appFallbackPage">
      <div className="appEmpty">
        <div className="appEmptyTitle">没有这个页面</div>
        <div className="appEmptyHint">路径「{pathname}」不在应用的页面路由里。</div>
        <button
          type="button"
          className="button primary"
          onClick={() => {
            void navigate(PATH.home);
          }}
        >
          回到主界面
        </button>
      </div>
    </div>
  );
}
