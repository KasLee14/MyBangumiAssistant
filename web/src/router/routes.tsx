/**
 * 路由表
 *
 * 职责：列出全部页面分支及其对应组件。
 * 边界：不含布局层，页面自带外壳。
 */
import { lazy, Suspense, type ReactNode } from 'react';
import type { RouteObject } from 'react-router';

import { PATH } from '../constants/paths';
import { MainPage } from '../page/mainPage';
import { ToolsPage } from '../page/tools';
import { NotFoundPage } from './NotFound';

/** 实验室按需加载：示例载荷不进主包 */
const LabPage = lazy(async () => {
  const module = await import('../page/lab');
  return { default: module.LabPage };
});

/** Agent 配置按需加载：提示词与工具目录不进主包 */
const AgentPage = lazy(async () => {
  const module = await import('../page/agent');
  return { default: module.AgentPage };
});

/** 按需加载页面的占位 */
function LazyPage({ children }: { children: ReactNode }): ReactNode {
  return <Suspense fallback={null}>{children}</Suspense>;
}

/** 全部页面分支 */
export const routes: RouteObject[] = [
  { path: PATH.home, element: <MainPage /> },
  {
    path: PATH.lab,
    element: (
      <LazyPage>
        <LabPage />
      </LazyPage>
    )
  },
  { path: PATH.tools, element: <ToolsPage /> },
  {
    path: PATH.agent,
    element: (
      <LazyPage>
        <AgentPage />
      </LazyPage>
    )
  },
  { path: '*', element: <NotFoundPage /> }
];
