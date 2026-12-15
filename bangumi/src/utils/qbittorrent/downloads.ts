/**
 * 下载目录
 *
 * 职责：清理番名、按根目录生成子目录并守住路径越界。
 * 边界：只算本地路径与建目录，不碰 qBittorrent。
 */
import { mkdirSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';

import { AppError } from '../error/index.js';

/** 文件名最长字符数 */
const MAX_NAME_LENGTH = 120;

/** Windows 保留设备名 */
const RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;

/** Windows 非法字符 */
// eslint-disable-next-line no-control-regex -- Windows 文件名要过滤 0x00–0x1F
const ILLEGAL_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g;

/** 只判断是否含非法字符 */
// eslint-disable-next-line no-control-regex -- 同上，控制字符必须命中
const ILLEGAL_CHARS_TEST = /[<>:"/\\|?*\u0000-\u001f]/;

/** 清理一段可作目录名的文本 */
export function sanitizeFolderName(name: string): string {
  const cleaned = name
    .replace(ILLEGAL_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, MAX_NAME_LENGTH)
    .replace(/[. ]+$/, '');
  if (cleaned === '' || RESERVED_NAME.test(cleaned)) return 'Unknown';
  return cleaned;
}

/** 番剧名转默认子目录名 */
export function folderNameFor(title: string, bgmId: number): string {
  const base = title.trim() !== '' ? title : `bgm-${bgmId}`;
  return sanitizeFolderName(base);
}

/** 把盘符根补成目录写法 */
export function normalizeWindowsRoot(root: string): string {
  const trimmed = root.trim();
  return /^[a-zA-Z]:$/.test(trimmed) ? `${trimmed}\\` : trimmed;
}

/** 判断目标是否仍在根目录内 */
function inside(root: string, target: string): boolean {
  const rel = relative(root, target);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

/** 对外判断某个目录是否落在下载根目录内 */
export function isInsideRoot(root: string, target: string): boolean {
  if (root.trim() === '' || target.trim() === '') return false;
  return inside(resolve(normalizeWindowsRoot(root)), resolve(target));
}

/** 校验自定义路径段，不允许非法字符与保留名 */
function assertSegmentSafe(segment: string): void {
  if (ILLEGAL_CHARS_TEST.test(segment) || RESERVED_NAME.test(segment)) {
    throw new AppError('INVALID_INPUT', `保存目录包含 Windows 不允许的名称：${segment}`);
  }
}

/**
 * 生成并创建保存目录。
 *
 * `custom` 为空时用根目录下的番名子目录；相对路径按根目录展开，绝对路径必须在根目录内。
 */
export function prepareSavePath(
  root: string,
  custom: string | null | undefined,
  defaultFolder: string
): string {
  const rootResolved = resolve(normalizeWindowsRoot(root));
  const value = (custom ?? '').trim();
  let target: string;
  if (value === '') {
    target = resolve(rootResolved, sanitizeFolderName(defaultFolder));
  } else {
    target = isAbsolute(value) ? resolve(value) : resolve(rootResolved, value);
    for (const segment of relative(rootResolved, target).split(/[\\/]/)) {
      if (segment !== '') assertSegmentSafe(segment);
    }
  }
  if (!inside(rootResolved, target)) {
    throw new AppError('INVALID_INPUT', '保存目录必须位于下载根目录之内。');
  }
  try {
    mkdirSync(target, { recursive: true });
  } catch {
    /* 建不出来时交给 qBittorrent 再试一次 */
  }
  return target;
}
