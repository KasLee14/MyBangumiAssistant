import type { RouteObject } from 'react-router';
import { LabPage } from '../page/lab';
import { MainPage } from '../page/mainPage';
import { NotFoundPage } from './NotFound';
import { PATH } from '../constants/paths';

/**
 * 路由表：**全应用页面分支的唯一入口**。
 *
 * 主界面 `/`、卡片实验室 `/lab`，外加全局未命中 `*`。这张表只管「哪个地址渲染哪个页面」：
 * 会话、弹窗、过程区开合不进 URL，它们在 store（见 `web/docs/agents/router.md` 规则 4）。
 *
 * 页面少到不需要 `RootLayout`：原先那一层只返回裸 `<Outlet />` 并在 `/library` 分支上改标题，
 * 文档页删除后它退化成空包装，一并去掉——`#root` 与页面 `.appFrame` 的布局关系没有变化。
 * 将来需要跨页布局或按路径改标题时，再加回一层不影响这三项。
 *
 * 路径字面量一律从 `constants/paths` 取，不在表里写裸字符串。
 */
export const routes: RouteObject[] = [
  { path: PATH.home, element: <MainPage /> },
  { path: PATH.lab, element: <LabPage /> },
  { path: '*', element: <NotFoundPage /> },
];
