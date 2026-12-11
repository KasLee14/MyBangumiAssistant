/**
 * 视觉回归存储
 *
 * 职责：定位基线目录与运行产物目录，持有最近一次执行的进度快照。
 * 边界：不执行、不比对；图片字节由调用方传入。
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type {
  VisualProgressView,
  VisualRecordSummaryView,
  VisualRecordView,
  VisualRunView
} from '@bgm/contract';

/** 仓库根：编译后本文件在 `bangumi/dist/src/utils/web/visual/`，上六级回到根。 */
const ROOT = resolve(fileURLToPath(new URL('../../../../../../', import.meta.url)));

/** 允许的工作根；测试可用 `BGM_VISUAL_ROOT` 指向别处。 */
export function repoRoot(): string {
  const custom = process.env.BGM_VISUAL_ROOT;
  return custom !== undefined && custom !== '' ? resolve(custom) : ROOT;
}

/** 基线根目录：按平台分开，不同平台字体与抗锯齿不同。 */
export function baselineRoot(): string {
  return join(repoRoot(), 'web', 'visual', 'baselines', process.platform);
}

/** 运行产物根目录；它在 `runtime/` 下，已被 gitignore。 */
export function runRoot(): string {
  return join(repoRoot(), 'runtime', 'visual');
}

/** 一条用例的基线文件路径。 */
export function baselinePath(component: string, id: string): string {
  return join(baselineRoot(), component, `${id}.png`);
}

/** 读基线；没有则返回 undefined。 */
export function readBaseline(component: string, id: string): Buffer | undefined {
  const path = baselinePath(component, id);
  return existsSync(path) ? readFileSync(path) : undefined;
}

/** 判断是否已有基线。 */
export function hasBaseline(component: string, id: string): boolean {
  return existsSync(baselinePath(component, id));
}

/** 写基线：把本次截图固定成以后比对的标准。 */
export function writeBaseline(component: string, id: string, bytes: Buffer): void {
  mkdirSync(join(baselineRoot(), component), { recursive: true });
  writeFileSync(baselinePath(component, id), bytes);
}

/** 一次执行的产物目录，形如 `20261202-193512-ab12`。 */
export function newRunDir(): string {
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const tail = Math.random().toString(16).slice(2, 6);
  return `${stamp}-${tail}`;
}

/** 产物目录的绝对路径；不存在就建出来。 */
export function ensureRunDir(runId: string): string {
  const dir = join(runRoot(), runId);
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** 写一个产物文件。 */
export function writeRunFile(runId: string, name: string, bytes: Buffer): void {
  writeFileSync(join(ensureRunDir(runId), name), bytes);
}

/** 读一个产物文件；名字非法或不存在时返回 undefined。 */
export function readRunFile(runId: string, name: string): Buffer | undefined {
  if (!/^[A-Za-z0-9._-]+$/.test(runId) || !/^[A-Za-z0-9._-]+\.png$/.test(name)) return undefined;
  const path = join(runRoot(), runId, name);
  return existsSync(path) ? readFileSync(path) : undefined;
}

/** 一次执行的索引：把结果整份落盘，浏览器之后还能按目录回看。 */
export type RunMeta = VisualRunView;

/** 写执行索引，供浮窗与 CLI 事后认领产物。 */
export function writeRunMeta(runId: string, meta: RunMeta): void {
  writeFileSync(join(ensureRunDir(runId), 'meta.json'), JSON.stringify(meta, null, 2));
}

/** 读一条执行的索引。 */
export function readRunMeta(runId: string): RunMeta | undefined {
  const path = join(runRoot(), runId, 'meta.json');
  if (!existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as RunMeta;
  } catch {
    return undefined;
  }
}

/** 找某条用例最近一次执行；目录名以时间戳开头，字典序即时间序。 */
export function latestRunOf(caseId: string): { runId: string; meta: RunMeta } | undefined {
  if (!existsSync(runRoot())) return undefined;
  let best: { runId: string; meta: RunMeta } | undefined;
  for (const runId of readdirSync(runRoot())) {
    const meta = readRunMeta(runId);
    if (meta?.caseId !== caseId) continue;
    if (best === undefined || runId > best.runId) best = { runId, meta };
  }
  return best;
}

/** 记录 ID 的形状：时间戳加四位随机，与产物目录同名规则 */
const RECORD_ID = /^\d{14}-[0-9a-f]{4}$/;

/** 保留的记录份数；更早的连产物一起清 */
const KEEP_RECORDS = 20;

/** 记录根目录：每次全量执行一份 */
export function recordRoot(): string {
  return join(runRoot(), 'records');
}

/** 生成一个记录 ID */
export function newRecordId(): string {
  return newRunDir();
}

/** 记录文件路径；ID 不像记录名时返回 null */
function recordPath(id: string): string | null {
  return RECORD_ID.test(id) ? join(recordRoot(), `${id}.json`) : null;
}

/** 写一份记录：先落盘，再裁到最近若干份并清掉被裁记录独占的产物 */
export function writeRecord(record: VisualRecordView): void {
  const path = recordPath(record.summary.id);
  if (path === null) return;
  mkdirSync(recordRoot(), { recursive: true });
  writeFileSync(path, JSON.stringify(record, null, 2));
  pruneRecords();
}

/** 列记录摘要：目录名即时间序，倒序返回 */
export function listRecords(): VisualRecordSummaryView[] {
  if (!existsSync(recordRoot())) return [];
  return readdirSync(recordRoot())
    .filter(name => name.endsWith('.json'))
    .map(name => readRecord(name.slice(0, -5))?.summary)
    .filter((item): item is VisualRecordSummaryView => item !== undefined)
    .sort((left, right) => (left.id < right.id ? 1 : -1));
}

/** 读一份记录 */
export function readRecord(id: string): VisualRecordView | undefined {
  const path = recordPath(id);
  if (path === null || !existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as VisualRecordView;
  } catch {
    return undefined;
  }
}

/** 裁掉过老的记录，并删掉只被它们引用的产物目录 */
function pruneRecords(): void {
  const ids = readdirSync(recordRoot())
    .filter(name => name.endsWith('.json'))
    .map(name => name.slice(0, -5))
    .filter(id => RECORD_ID.test(id))
    .sort();
  const stale = ids.slice(0, Math.max(0, ids.length - KEEP_RECORDS));
  if (stale.length === 0) return;
  const live = new Set<string>();
  for (const id of ids.slice(-KEEP_RECORDS)) {
    for (const item of readRecord(id)?.cases ?? []) live.add(item.run.runId);
  }
  for (const id of stale) {
    for (const item of readRecord(id)?.cases ?? []) {
      const runId = item.run.runId;
      if (live.has(runId) || !RECORD_ID.test(runId)) continue;
      rmSync(join(runRoot(), runId), { recursive: true, force: true });
    }
    rmSync(join(recordRoot(), `${id}.json`), { force: true });
  }
}

/** 当前进度：正在跑的用例与已完成结果。 */
let current: { caseId: string | null; running: boolean; runs: VisualRunView[] } = {
  caseId: null,
  running: false,
  runs: []
};

/** 读进度快照。 */
export function progress(): VisualProgressView {
  return { caseId: current.caseId, running: current.running, runs: [...current.runs] };
}

/** 开始执行一条用例；已有执行在跑时返回 false。 */
export function begin(caseId: string, reset: boolean): boolean {
  if (current.running) return false;
  current = { caseId, running: true, runs: reset ? [] : [...current.runs] };
  return true;
}

/** 记录一条结果。 */
export function record(run: VisualRunView): void {
  current.runs = [...current.runs.filter(item => item.caseId !== run.caseId), run];
}

/** 结束执行。 */
export function settle(): void {
  current = { ...current, running: false };
}
