/**
 * 打包过滤规则
 *
 * 职责：判断运行时文件是否需要跳过
 * 边界：只匹配文件名与文件类型，不改内容
 */
import { statSync } from 'node:fs';
import { basename } from 'node:path';

/** 需要从宿主运行目录排除的后缀 */
const runtimeTrimPattern =
  /\.(?:(?:js|mjs|cjs|css)\.map|d\.(?:ts|mts|cts)(?:\.map)?|tsbuildinfo)$/i;

/** 判断运行时复制是否跳过源路径 */
export function runtimeCopyFilter(source) {
  if (!runtimeTrimPattern.test(basename(source))) return true;
  return !statSync(source).isFile();
}
