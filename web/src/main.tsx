/**
 * 应用装配入口
 *
 * 职责：挂载路由、redux Provider 与样式链。
 * 边界：不写路由逻辑，分流在 router 里。
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';

import { AppRouter } from './router';
import { store } from './store';

import './styles/base/color/bgm.css';
import './styles/base/color/app.css';
import './styles/base/typography/typography.css';
import './styles/base/motion/motion.css';
import './styles/base/space/space.css';
import './styles/base/elevation/elevation.css';
import './styles/base/shape/shape.css';
import './styles/base/interaction/interaction.css';
import './styles/common.css';
import './components/hoverCard/hoverCard.css';
import './components/branchMenu/branchMenu.css';
import './components/segment/segment.css';
import './styles/dock.css';
import './page/mainPage/styles/frame.css';
import './page/mainPage/styles/launch.css';
import './page/mainPage/styles/me.css';
import './page/mainPage/styles/composer.css';
import './page/mainPage/styles/cards.css';
import './page/mainPage/styles/modal.css';
import './page/mainPage/styles/eval.css';
import './page/mainPage/styles/fusion.css';
import './page/mainPage/styles/fusion-dialog.css';
import './styles/views.css';
import './page/tools/styles/tools.css';
import './page/agent/styles/agent.css';
import './page/test/styles/lab.css';
import './page/test/styles/test.css';
import './page/test/styles/records.css';
import './page/test/styles/regression.css';

/** 挂载容器 */
const container = document.getElementById('root');
if (!container) throw new Error('缺少 #root 容器。');

createRoot(container).render(
  <StrictMode>
    <Provider store={store}>
      <AppRouter />
    </Provider>
  </StrictMode>
);
