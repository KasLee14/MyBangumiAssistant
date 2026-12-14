/**
 * 已移出资源
 *
 * 职责：记录用户移出的下载资源，供自动检查跳过。
 * 边界：只写本机文件；不改订阅规则与下载记录。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { AppError } from '../error/index.js';

/** 忽略文件名 */
const IGNORED_FILE = 'bgm-download-ignored.json';

/** 忽略条数上限，超出按加入时间淘汰 */
const MAX_IGNORED = 500;

/** 文件版本 */
const VERSION = 1;

/** 一条已移出的资源 */
export interface IgnoredRelease {
  /** Bangumi 条目 ID */
  bgmId: number;
  /** AniBT 资源 ID */
  releaseId: string;
  /** 加入时间（毫秒时间戳） */
  addedAt: number;
}

/** 读一条记录；形状不合法返回 null */
function ignoredOf(raw: unknown): IgnoredRelease | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  if (
    typeof row.bgmId !== 'number' ||
    !Number.isInteger(row.bgmId) ||
    typeof row.releaseId !== 'string' ||
    row.releaseId === ''
  ) {
    return null;
  }
  return {
    bgmId: row.bgmId,
    releaseId: row.releaseId,
    addedAt: typeof row.addedAt === 'number' ? row.addedAt : 0
  };
}

/** 读全部记录，按加入时间倒序 */
export function readIgnored(agentDir: string): IgnoredRelease[] {
  const path = join(agentDir, IGNORED_FILE);
  if (!existsSync(path)) return [];
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf-8'));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
    const rows = (parsed as Record<string, unknown>).items;
    if (!Array.isArray(rows)) return [];
    return rows
      .map(ignoredOf)
      .filter((item): item is IgnoredRelease => item !== null)
      .sort((left, right) => right.addedAt - left.addedAt)
      .slice(0, MAX_IGNORED);
  } catch {
    return [];
  }
}

/** 写全部记录 */
function writeIgnored(agentDir: string, items: readonly IgnoredRelease[]): void {
  const path = join(agentDir, IGNORED_FILE);
  try {
    writeFileSync(
      path,
      `${JSON.stringify({ version: VERSION, items: items.slice(0, MAX_IGNORED) }, null, 2)}\n`,
      'utf-8'
    );
  } catch (error) {
    throw new AppError(
      'DOWNLOAD_IGNORED_WRITE_FAILED',
      `写入已移出资源失败：${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/** 记下一条已移出的资源；重复移出只保留最新时间 */
export function ignoreRelease(agentDir: string, bgmId: number, releaseId: string): void {
  const items = readIgnored(agentDir).filter(
    item => item.bgmId !== bgmId || item.releaseId !== releaseId
  );
  writeIgnored(agentDir, [{ bgmId, releaseId, addedAt: Date.now() }, ...items]);
}

/** 取一条订阅下已移出的资源 ID */
export function ignoredIdsOf(agentDir: string, bgmId: number): Set<string> {
  return new Set(
    readIgnored(agentDir)
      .filter(item => item.bgmId === bgmId)
      .map(item => item.releaseId)
  );
}

/** 清掉一条订阅的移出记录 */
export function clearIgnored(agentDir: string, bgmId: number): void {
  const items = readIgnored(agentDir).filter(item => item.bgmId !== bgmId);
  writeIgnored(agentDir, items);
}
