/**
 * 下载记录
 *
 * 职责：读写 bgm-download-records.json，按 releaseId 覆盖。
 * 边界：只写本机文件；任务状态由 service 查询后回写。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type {
  DownloadFailureStage,
  DownloadRecord,
  DownloadRecordStatus,
  DownloadSource
} from '@bgm/contract';

import { AppError } from '../error/index.js';

/** 记录文件名 */
const RECORDS_FILE = 'bgm-download-records.json';

/** 记录条数上限 */
const MAX_RECORDS = 1000;

/** 文件版本 */
const VERSION = 1;

/** 合法状态 */
const STATUSES: readonly DownloadRecordStatus[] = [
  'submitted',
  'downloading',
  'completed',
  'paused',
  'failed'
];

/** 取可空字符串 */
function nullableText(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

/** 取可空整数 */
function nullableInteger(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

/** 取可空非负字节数 */
function nullableBytes(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** 取失败阶段；非失败状态一律为 null */
function failureStageOf(status: DownloadRecordStatus, value: unknown): DownloadFailureStage | null {
  if (status !== 'failed') return null;
  return value === 'task' ? 'task' : 'add';
}

/** 读一条记录；形状不合法返回 null */
function recordOf(raw: unknown): DownloadRecord | null {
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
  const status = STATUSES.find(candidate => candidate === row.status) ?? 'submitted';
  const source: DownloadSource = row.source === 'manual' ? 'manual' : 'auto';
  return {
    bgmId: row.bgmId,
    title: typeof row.title === 'string' ? row.title : '',
    image: nullableText(row.image),
    releaseId: row.releaseId,
    releaseTitle: typeof row.releaseTitle === 'string' ? row.releaseTitle : '',
    groupName: nullableText(row.groupName),
    resolution: nullableText(row.resolution),
    size: nullableBytes(row.size),
    episode: nullableText(row.episode),
    episodeNumber: nullableInteger(row.episodeNumber),
    infoHash: nullableText(row.infoHash),
    savePath: typeof row.savePath === 'string' ? row.savePath : '',
    category: typeof row.category === 'string' ? row.category : '',
    addedAt: typeof row.addedAt === 'number' ? row.addedAt : Date.now(),
    status,
    progress: typeof row.progress === 'number' ? Math.max(0, Math.min(1, row.progress)) : 0,
    error: nullableText(row.error),
    failureStage: failureStageOf(status, row.failureStage),
    torrentName: nullableText(row.torrentName),
    source
  };
}

/** 读全部记录，按添加时间倒序 */
export function readRecords(agentDir: string): DownloadRecord[] {
  const path = join(agentDir, RECORDS_FILE);
  if (!existsSync(path)) return [];
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf-8'));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
    const rows = (parsed as Record<string, unknown>).records;
    if (!Array.isArray(rows)) return [];
    return rows
      .map(recordOf)
      .filter((record): record is DownloadRecord => record !== null)
      .sort((left, right) => right.addedAt - left.addedAt)
      .slice(0, MAX_RECORDS);
  } catch {
    return [];
  }
}

/** 写全部记录 */
export function writeRecords(agentDir: string, records: readonly DownloadRecord[]): void {
  const path = join(agentDir, RECORDS_FILE);
  try {
    writeFileSync(
      path,
      `${JSON.stringify({ version: VERSION, records: records.slice(0, MAX_RECORDS) }, null, 2)}\n`,
      'utf-8'
    );
  } catch (error) {
    throw new AppError(
      'DOWNLOAD_RECORD_WRITE_FAILED',
      `写入下载记录失败：${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/** 按 releaseId 写入或替换一条记录 */
export function upsertRecord(agentDir: string, record: DownloadRecord): DownloadRecord[] {
  const records = readRecords(agentDir).filter(item => item.releaseId !== record.releaseId);
  const next = [record, ...records].slice(0, MAX_RECORDS);
  writeRecords(agentDir, next);
  return next;
}

/** 删除一条记录；返回是否真的删掉 */
export function removeRecord(agentDir: string, releaseId: string): boolean {
  const records = readRecords(agentDir);
  const next = records.filter(record => record.releaseId !== releaseId);
  if (next.length === records.length) return false;
  writeRecords(agentDir, next);
  return true;
}

/** 按 Info Hash 找一条已提交记录 */
export function findByHash(
  records: readonly DownloadRecord[],
  hash: string
): DownloadRecord | null {
  return records.find(record => record.infoHash === hash) ?? null;
}
