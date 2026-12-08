/**
 * 浏览器定位
 *
 * 职责：优先用环境变量指定的 Chromium，其次扫本机 Playwright 缓存里版本最高的。
 * 边界：不下载、不安装；找不到就交给 Playwright 自己报错。
 */
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { AutoProxyManager } from '../../bangumi/proxy.js';

/** 各平台 Playwright 缓存里 Chromium 的相对路径。 */
function binaryIn(dir: string): string | undefined {
  const candidates =
    process.platform === 'win32'
      ? [join(dir, 'chrome-win64', 'chrome.exe'), join(dir, 'chrome-win32', 'chrome.exe')]
      : process.platform === 'darwin'
        ? [join(dir, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium')]
        : [join(dir, 'chrome-linux', 'chrome')];
  return candidates.find(candidate => existsSync(candidate));
}

/** Playwright 缓存目录：Windows 在 LOCALAPPDATA，其余在 ~/.cache。 */
function cacheRoot(): string {
  if (process.platform === 'win32') {
    return join(process.env.LOCALAPPDATA ?? homedir(), 'ms-playwright');
  }
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Caches', 'ms-playwright');
  return join(homedir(), '.cache', 'ms-playwright');
}

/** 按版本号降序排；目录名形如 `chromium-1248`。 */
function byVersionDesc(left: string, right: string): number {
  const leftVersion = Number(left.replace(/\D/g, ''));
  const rightVersion = Number(right.replace(/\D/g, ''));
  return rightVersion - leftVersion;
}

/**
 * 找 Chromium 可执行文件。
 *
 * playwright-core 的默认查找按它自带版本号来：本机缓存若是别的版本（比如 1.63 要 1243、
 * 实际装的是 1248），默认启动会直接报「Executable doesn't exist」。这里显式挑一个真实的。
 */
export function findChromium(): string | undefined {
  const custom = process.env.BGM_VISUAL_CHROMIUM;
  if (custom !== undefined && custom !== '' && existsSync(custom)) return custom;
  const root = cacheRoot();
  if (!existsSync(root)) return undefined;
  const dirs = readdirSync(root)
    .filter(name => name.startsWith('chromium-') && !name.startsWith('chromium_headless_shell-'))
    .sort(byVersionDesc);
  for (const name of dirs) {
    const found = binaryIn(join(root, name));
    if (found !== undefined) return found;
  }
  return undefined;
}

/** 汇报定位结果，供启动日志与失败提示使用。 */
export function chromiumNote(): string {
  const found = findChromium();
  if (found !== undefined) return `Chromium：${found}`;
  return `Chromium：未找到本机缓存（${cacheRoot()}）；可用 BGM_VISUAL_CHROMIUM 指定可执行文件。`;
}

/** 代理判定实例：注册表只查一次，15 秒内复用。 */
const proxyManager = new AutoProxyManager();

/**
 * 找宿主机器的出口代理。
 *
 * Playwright 默认不读系统代理，而封面图床在需要代理的机器上直连不通：不把代理交给浏览器，
 * 截图里的封面就全是裂图，基线也就失去了意义。
 */
export async function findProxy(): Promise<string | undefined> {
  const policy = await proxyManager.resolvePolicy();
  return policy.https ?? policy.http ?? undefined;
}
