/**
 * 本人账号配置
 *
 * 职责：读写 Pi 数据目录里的 bangumi-profile.json，并校验 username 格式。
 * 边界：不碰网络、会话与模型；文件缺失或损坏按未配置处理。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { AppError } from '../error/index.js';

/** 账号文件名，与 models.json 同目录 */
const PROFILE_FILE = 'bangumi-profile.json';
/** username 长度上限，与上游路径参数一致 */
const MAX_USERNAME = 100;
/** 合法 username：字母、数字与下划线 */
const USERNAME_PATTERN = new RegExp(`^[A-Za-z0-9_]{1,${MAX_USERNAME}}$`);

/** 校验 Bangumi username：只允许字母、数字与下划线 */
export function normalizeUsername(value: string): string {
  const username = value.trim();
  if (!USERNAME_PATTERN.test(username)) {
    throw new AppError(
      'INVALID_USERNAME',
      'Bangumi 用户名只能由字母、数字或下划线组成，例如 630841。'
    );
  }
  return username;
}

/** 读本机保存的账号；文件缺失、格式错误或字段为空都返回 null */
export function readProfile(agentDir: string): string | null {
  const path = join(agentDir, PROFILE_FILE);
  if (!existsSync(path)) return null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf-8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    const username = (parsed as Record<string, unknown>).username;
    return typeof username === 'string' && username.trim() !== '' ? username.trim() : null;
  } catch {
    return null;
  }
}

/** 写本机账号；传 null 表示清除，失败抛错、不改原文件 */
export function writeProfile(agentDir: string, username: string | null): void {
  const path = join(agentDir, PROFILE_FILE);
  try {
    if (username === null) {
      writeFileSync(path, `${JSON.stringify({}, null, 2)}\n`, 'utf-8');
      return;
    }
    writeFileSync(path, `${JSON.stringify({ username }, null, 2)}\n`, 'utf-8');
  } catch (error) {
    throw new AppError(
      'PROFILE_WRITE_FAILED',
      `写入账号配置失败：${error instanceof Error ? error.message : String(error)}`
    );
  }
}
