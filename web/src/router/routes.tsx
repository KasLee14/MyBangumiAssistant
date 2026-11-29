/**
 * 路由表
 *
 * 职责：列出全部页面分支及其对应组件。
 * 边界：不含布局层，页面自带外壳。
 */
import type { RouteObject } from 'react-router';
import { LabPage } from '../page/lab';
import { MainPage } from '../page/mainPage';
import { ToolsPage } from '../page/tools';
import { NotFoundPage } from './NotFound';
import { PATH } from '../constants/paths';

/** 全部页面分支 */
export const routes: RouteObject[] = [
  { path: PATH.home, element: <MainPage /> },
  { path: PATH.lab, element: <LabPage /> },
  { path: PATH.tools, element: <ToolsPage /> },
  { path: '*', element: <NotFoundPage /> },
];
