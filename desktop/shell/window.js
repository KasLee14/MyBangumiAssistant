/**
 * 窗口外观
 *
 * 职责：给出 BrowserWindow 选项；Windows 隐藏系统标题栏，窗口按钮自绘。
 * 边界：只返回配置对象，不创建窗口、不碰事件。
 */
import { join } from 'node:path';

/**
 * 窗口图标：Windows 用多尺寸 ICO（16/24/32/48/256），由 `npm run build:icon` 从
 * assets/icon/app-icon-solid.svg 生成。放在仓库根而不是 desktop/ 下，是为了和 web favicon 共用一套图形。
 */
const ICON_PATH = join(import.meta.dirname, '..', '..', 'assets', 'icon', 'app-icon.ico');

/** 窗口尺寸与底色；底色取前端首屏预涂色，避免加载前白闪。 */
const WINDOW_OPTIONS = {
  width: 1280,
  height: 880,
  minWidth: 960,
  minHeight: 640,
  title: 'Bangumi 助手',
  backgroundColor: '#fdf1f2',
  show: false,
  webPreferences: {
    preload: join(import.meta.dirname, '..', 'preload.cjs'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    spellcheck: false,
  },
};

/**
 * 窗口外观：仅 Windows 用无边框窗口 + 自绘按钮。
 *
 * 用 `frame: false` 而不是 `titleBarStyle: 'hidden'`：后者在 Windows 上保留系统
 * 边框，`-webkit-app-region: drag` 不会触发原生窗口拖动；frameless 窗口下才是
 * 标准的「原生拖动 + 自绘按钮」组合（Obsidian 同款）。
 * 窗口按钮由渲染进程注入（见 shell/titlebar.js），页面铺满整个窗口。
 */
export function windowOptions() {
  if (process.platform !== 'win32') return WINDOW_OPTIONS;
  // Windows 任务栏与 Alt+Tab 取这里的 icon；其他平台没有对应的 icns，先不传。
  return { ...WINDOW_OPTIONS, frame: false, icon: ICON_PATH };
}
