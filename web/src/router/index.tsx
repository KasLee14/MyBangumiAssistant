/**
 * 路由装配
 *
 * 职责：创建浏览器路由实例并导出路由出口。
 * 边界：不含路由表，表在 routes 里。
 */
import type { ReactNode } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { routes } from './routes';

/** 路由实例 */
const router = createBrowserRouter(routes);

/** 路由出口 */
export function AppRouter(): ReactNode {
  return <RouterProvider router={router} />;
}
