/**
 * 保存目录定位
 *
 * 职责：把一条记录的保存目录交给系统文件管理器。
 * 边界：只打开已存在的目录；不删除、不移动任何文件。
 */
import { execFile } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';

/** 各平台的文件管理器命令 */
const OPENERS: Record<string, { command: string; args: (path: string) => string[] }> = {
  win32: { command: 'explorer.exe', args: path => [path] },
  darwin: { command: 'open', args: path => [path] },
  linux: { command: 'xdg-open', args: path => [path] }
};

/** 目录是否已存在且确实是目录 */
export function isDirectory(path: string): boolean {
  try {
    return existsSync(path) && statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** 在文件管理器里打开目录；失败返回原因 */
export function revealFolder(path: string): { opened: boolean; message: string | null } {
  const opener = OPENERS[process.platform];
  if (opener === undefined) {
    return { opened: false, message: `当前系统不支持自动打开目录（${process.platform}）。` };
  }
  if (!isDirectory(path)) return { opened: false, message: '保存目录还不存在。' };
  try {
    execFile(opener.command, opener.args(path), { windowsHide: false }, () => {
      /* explorer 的退出码不可靠，失败也不回写 */
    });
    return { opened: true, message: null };
  } catch {
    return { opened: false, message: '无法打开文件管理器，请按路径手动打开。' };
  }
}
