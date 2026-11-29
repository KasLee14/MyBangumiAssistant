/**
 * 无边框标题栏
 *
 * 职责：注入顶部拖拽层与自绘窗口按钮，转发最小化、最大化与关闭。
 * 边界：只在 Windows 注入；不改 web/ 源码，按钮浮在页面之上。
 */
import { BrowserWindow, ipcMain } from 'electron';

/** 顶部常驻拖拽层高度：只占窗口最上沿，不压侧栏内容。 */
const TOP_STRIP_HEIGHT = 12;
/** 主区顶部拖拽层高度：停在顶部时可拖这一条，滚动后收到下值。 */
const STAGE_DRAG_HEIGHT = 36;
/** 滚动后主区拖拽层保留的高度：仍能拖，又不至于压住太多消息。 */
const STAGE_DRAG_SCROLLED = 14;
/** 窗口按钮高度与宽度。 */
const CONTROL_HEIGHT = 40;
const CONTROL_WIDTH = 46;

/**
 * 标题栏样式：原生拖拽区与自绘按钮样式。
 *
 * 页面铺满整个窗口，只在这两层薄条上留 `app-region: drag`（Chromium 的原生
 * 窗口拖动）：顶部窄带全宽常驻，主区顶部那条在滚动后由脚本收起，避免压住消息。
 */
const CHROME_CSS = `
  .appSidebar { z-index: 3; }
  .appSidebarTop { -webkit-app-region: drag; }
  .appSidebarTop .appSidebarBrand,
  .appSidebarTop .appSidebarStatus,
  .appSidebarTop .appIconButton { -webkit-app-region: no-drag; }
  #bgm-desktop-topstrip {
    position: fixed; top: 0; left: 0; right: ${CONTROL_WIDTH * 3}px; height: ${TOP_STRIP_HEIGHT}px;
    -webkit-app-region: drag; z-index: 2;
  }
  #bgm-desktop-stagedrag {
    position: fixed; top: 0; left: 0; right: ${CONTROL_WIDTH * 3}px; height: ${STAGE_DRAG_HEIGHT}px;
    -webkit-app-region: drag; z-index: 2;
  }
  #bgm-desktop-controls {
    position: fixed; top: 0; right: 0; display: flex; height: ${CONTROL_HEIGHT}px;
    z-index: 2147483647; -webkit-app-region: no-drag;
  }
  #bgm-desktop-controls button {
    display: inline-flex; align-items: center; justify-content: center;
    width: ${CONTROL_WIDTH}px; height: ${CONTROL_HEIGHT}px; margin: 0; padding: 0;
    border: 0; border-radius: 0; background: transparent;
    color: var(--bgm-text-strong, #4a3a3c); cursor: default;
    -webkit-app-region: no-drag;
  }
  #bgm-desktop-controls button:hover {
    background: color-mix(in srgb, var(--bgm-primary, #ec6570) 10%, transparent);
  }
  #bgm-desktop-controls button:active {
    background: color-mix(in srgb, var(--bgm-primary, #ec6570) 18%, transparent);
  }
  #bgm-desktop-controls button[data-action='close']:hover { background: #e5484d; color: #ffffff; }
  #bgm-desktop-controls button[data-action='close']:active { background: #c9343a; color: #ffffff; }
`;

/**
 * 标题栏脚本：建按钮与拖拽层，接 preload 暴露的窗口控制。
 *
 * 主区拖拽层的左边界跟随侧栏宽度（收起时贴到窗口左边），
 * 滚动区一离开顶部就把它收起，顶部那 8px 窄带仍可拖。
 */
const CHROME_SCRIPT = `(() => {
  const bridge = window.bgmDesktop;
  if (!bridge || document.getElementById('bgm-desktop-controls') !== null) return;

  const icon = (body) => '<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true">' + body + '</svg>';
  const ICONS = {
    minimize: icon('<path d="M2 6h8" />'),
    maximize: icon('<rect x="2.5" y="2.5" width="7" height="7" />'),
    restore: icon('<rect x="2" y="2" width="5.5" height="5.5" /><path d="M4.5 10h5.5V4.5" />'),
    close: icon('<path d="M3 3l6 6M9 3l-6 6" />'),
  };

  const controls = document.createElement('div');
  controls.id = 'bgm-desktop-controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', '窗口控制');
  controls.innerHTML = [
    ['minimize', '最小化'],
    ['maximize', '最大化'],
    ['close', '关闭'],
  ].map(([action, label]) => '<button type="button" data-action="' + action + '" aria-label="' + label + '" title="' + label + '">' + ICONS[action] + '</button>').join('');
  document.body.appendChild(controls);

  const maximizeButton = controls.querySelector('[data-action="maximize"]');
  const setMaximized = (maximized) => {
    maximizeButton.innerHTML = maximized ? ICONS.restore : ICONS.maximize;
    maximizeButton.title = maximized ? '还原' : '最大化';
    maximizeButton.setAttribute('aria-label', maximizeButton.title);
  };
  bridge.onMaximizedChange(setMaximized);
  bridge.isMaximized().then(setMaximized).catch(() => {});

  controls.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button[data-action]');
    if (button === null) return;
    const action = button.dataset.action;
    if (action === 'minimize') bridge.minimize();
    else if (action === 'maximize') bridge.toggleMaximize();
    else if (action === 'close') bridge.close();
  });

  const topStrip = document.createElement('div');
  topStrip.id = 'bgm-desktop-topstrip';
  const stageDrag = document.createElement('div');
  stageDrag.id = 'bgm-desktop-stagedrag';
  document.body.append(topStrip, stageDrag);

  const sidebarWatch = new ResizeObserver(() => { syncStageDrag(); });
  let sidebar = null;
  const syncStageDrag = () => {
    const element = sidebar !== null && sidebar.isConnected ? sidebar : document.querySelector('.appSidebar');
    if (element === null) return;
    const changed = element !== sidebar;
    sidebar = element;
    stageDrag.style.left = Math.round(element.getBoundingClientRect().width) + 'px';
    if (changed) sidebarWatch.observe(element);
  };
  syncStageDrag();
  if (sidebar === null) {
    let remaining = 240;
    const findSidebar = () => {
      syncStageDrag();
      if (sidebar !== null || remaining-- <= 0) return;
      requestAnimationFrame(findSidebar);
    };
    requestAnimationFrame(findSidebar);
  }
  window.addEventListener('resize', syncStageDrag);

  document.addEventListener('scroll', (event) => {
    const target = event.target;
    if (!(target instanceof Element) || target.id !== 'app-stage-scroll') return;
    stageDrag.style.height = target.scrollTop > 0 ? '${STAGE_DRAG_SCROLLED}px' : '';
  }, true);
})()`;

/** 注入标题栏：样式与 DOM 各一次，页面重新导航时重来。 */
export function installTitlebar(contents) {
  if (process.platform !== 'win32') return;
  if (!contents.getURL().startsWith('http://')) return;
  void contents.insertCSS(CHROME_CSS);
  void contents.executeJavaScript(CHROME_SCRIPT).catch(() => { /* 页面卸载时忽略。 */ });
}

/** 把最大化状态同步给页面，按钮图标据此在「最大化 / 还原」间切换。 */
export function watchMaximized(window) {
  window.on('maximize', () => { window.webContents.send('bgm:maximized-changed', true); });
  window.on('unmaximize', () => { window.webContents.send('bgm:maximized-changed', false); });
}

/** 注册窗口控制：只接受渲染进程发来的三种动作与一次状态查询。 */
export function registerWindowControls() {
  if (process.platform !== 'win32') return;
  ipcMain.on('bgm:window-control', (event, action) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (window === null) return;
    if (action === 'minimize') window.minimize();
    else if (action === 'close') window.close();
    else if (action === 'toggle-maximize') {
      if (window.isMaximized()) window.unmaximize();
      else window.maximize();
    }
  });
  ipcMain.handle('bgm:is-maximized', event => {
    const window = BrowserWindow.fromWebContents(event.sender);
    return window?.isMaximized() ?? false;
  });
}
