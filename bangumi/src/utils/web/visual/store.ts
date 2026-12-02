/**
 * 视觉回归存储
 *
 * 职责：定位基线目录与运行产物目录，持有最近一次执行的进度快照。
 * 边界：不执行、不比对；图片字节由调用方传入。
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { VisualProgressView, VisualRunView } from '@bgm/contract';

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

/** 清掉早先的运行产物，只留最近一次；跑一次整批就会攒很多图。 */
export function pruneRuns(keep: readonly string[]): void {
  if (!existsSync(runRoot())) return;
  for (const name of readdirSync(runRoot())) {
    if (!keep.includes(name)) rmSync(join(runRoot(), name), { recursive: true, force: true });
  }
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
  try { return JSON.parse(readFileSync(path, 'utf8')) as RunMeta; } catch { return undefined; }
}

/** 找某条用例最近一次执行；目录名以时间戳开头，字典序即时间序。 */
export function latestRunOf(caseId: string): { runId: string; meta: RunMeta } | undefined {
  if (!existsSync(runRoot())) return undefined;
  let best: { runId: string; meta: RunMeta } | undefined;
  for (const runId of readdirSync(runRoot())) {
    const meta = readRunMeta(runId);
    if (meta === undefined || meta.caseId !== caseId) continue;
    if (best === undefined || runId > best.runId) best = { runId, meta };
  }
  return best;
}

/** 当前进度：正在跑的用例与已完成结果。 */
let current: { caseId: string | null; running: boolean; runs: VisualRunView[] } = {
  caseId: null, running: false, runs: [],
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
