/**
 * 渲染进程桥
 *
 * 职责：把窗口最小化、最大化、关闭与最大化状态暴露给页面。
 * 边界：只转发动作与状态；不读写页面内容，不接触网络与文件。
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bgmDesktop', {
  minimize: () => ipcRenderer.send('bgm:window-control', 'minimize'),
  toggleMaximize: () => ipcRenderer.send('bgm:window-control', 'toggle-maximize'),
  close: () => ipcRenderer.send('bgm:window-control', 'close'),
  isMaximized: () => ipcRenderer.invoke('bgm:is-maximized'),
  onMaximizedChange: listener => {
    const handler = (_event, maximized) => {
      listener(maximized);
    };
    ipcRenderer.on('bgm:maximized-changed', handler);
    return () => {
      ipcRenderer.removeListener('bgm:maximized-changed', handler);
    };
  }
});
