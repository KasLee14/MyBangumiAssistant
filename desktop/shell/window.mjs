/**
 * 窗口外观
 *
 * 职责：给出 BrowserWindow 选项；Windows 上隐藏系统标题栏，只留右上角窗口按钮。
 * 边界：只返回配置对象，不创建窗口、不碰事件。
 */
/** 窗口尺寸与底色；底色取前端首屏预涂色，避免加载前白闪。 */
const WINDOW_OPTIONS = {
  width: 1280,
  height: 880,
  minWidth: 960,
  minHeight: 640,
  title: 'Bangumi 助手',
  backgroundColor: '#fdf1f2',
  show: false,
  webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
};

/**
 * 顶部导航栏的高度。
 *
 * Windows 上不要系统标题栏，改用一条与页面同色的空白条：窗口按钮交给系统的
 * `titleBarOverlay` 画在右上角，左侧不放任何菜单；页面内容整体下移这一高度，
 * 空白处可拖动窗口。
 */
export const TITLEBAR_HEIGHT = 40;

/** 窗口外观：仅 Windows 用无标题栏 + 窗口按钮覆盖层。 */
export function windowOptions() {
  if (process.platform !== 'win32') return WINDOW_OPTIONS;
  return {
    ...WINDOW_OPTIONS,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#fdf1f2', symbolColor: '#5a4a4c', height: TITLEBAR_HEIGHT },
  };
}
