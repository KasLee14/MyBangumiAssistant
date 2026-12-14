/**
 * 回归派生
 *
 * 职责：模块与场景分组、场景状态、搜索匹配与检查项结果合并。
 * 边界：只读目录与结果，不执行、不取数。
 */
import type {
  InteractionRecordView,
  RegressionCaseView,
  RegressionCategory,
  RegressionScenarioView,
  RegressionStatus
} from '@bgm/contract';

import { PREVIEW_VIEWS, TEMPLATE_PREVIEWS } from '../../../components/views';

/** 品类文案 */
export const CATEGORY_TEXT: Readonly<Record<RegressionCategory, string>> = {
  mock: '模板交互',
  replay: '样本回放',
  live: '真实请求',
  flow: '用户流程',
  visual: '视觉用例'
};

/** 状态文案 */
export const STATUS_TEXT: Readonly<Record<RegressionStatus, string>> = {
  ok: '通过',
  fail: '失败',
  blocked: '阻塞',
  todo: '未运行'
};

/** 状态点用色 */
export const STATUS_TONE: Readonly<Record<RegressionStatus, string>> = {
  ok: 'pass',
  fail: 'error',
  blocked: 'changed',
  todo: 'idle'
};

/** 回归内页面 */
export type RegressionSuite = 'template' | 'component' | 'flow';

/** 业务组件名 */
export function componentName(kind: string): string {
  return PREVIEW_VIEWS.find(item => item.kind === kind)?.name ?? kind;
}

/** 模板名 */
export function templateName(id: string): string {
  if (id === 'workbench') return '工作台';
  return TEMPLATE_PREVIEWS.find(item => item.id === id)?.name ?? id;
}

/** 模块名：用户流程取场景名，其余取注册表 */
export function moduleNameOf(scene: RegressionScenarioView): string {
  if (scene.moduleKind === 'flow') return scene.label;
  if (scene.moduleKind === 'template') return templateName(scene.moduleKey);
  return componentName(scene.moduleKey);
}

/** 模块副标题：技术标识 */
export function moduleSubOf(scene: RegressionScenarioView): string {
  return scene.moduleKind === 'flow' ? '用户流程' : scene.moduleKey;
}

/** 一个模块分组 */
export interface ScenarioGroupView {
  /** 模块 ID */
  key: string;
  /** 模块类别 */
  kind: RegressionScenarioView['moduleKind'];
  /** 模块键 */
  moduleKey: string;
  /** 模块名 */
  name: string;
  /** 技术标识 */
  sub: string;
  /** 组内场景 */
  scenarios: RegressionScenarioView[];
}

/** 一个模块分组的视图 */
function groupOf(key: string, scenes: RegressionScenarioView[]): ScenarioGroupView {
  const first = scenes[0];
  return {
    key,
    kind: first?.moduleKind ?? 'component',
    moduleKey: first?.moduleKey ?? key,
    name: first === undefined ? key : moduleNameOf(first),
    sub: first === undefined ? key : moduleSubOf(first),
    scenarios: [...scenes]
  };
}

/** 按页面聚合模块：模板与组件按注册表顺序，流程按目录顺序 */
export function scenarioGroups(
  scenarios: readonly RegressionScenarioView[],
  suite: RegressionSuite
): ScenarioGroupView[] {
  const map = new Map<string, RegressionScenarioView[]>();
  for (const scene of scenarios) {
    if (scene.moduleKind !== suite) continue;
    const list = map.get(scene.moduleId) ?? [];
    list.push(scene);
    map.set(scene.moduleId, list);
  }
  const order =
    suite === 'template'
      ? [...TEMPLATE_PREVIEWS.map(item => 'template:' + item.id), 'template:workbench']
      : suite === 'component'
        ? PREVIEW_VIEWS.map(item => 'component:' + item.kind)
        : [...map.keys()];
  const groups: ScenarioGroupView[] = [];
  for (const key of order) {
    const scenes = map.get(key);
    if (scenes === undefined || scenes.length === 0) continue;
    groups.push(groupOf(key, scenes));
    map.delete(key);
  }
  for (const [key, scenes] of map) groups.push(groupOf(key, scenes));
  return groups;
}

/** 场景状态与结果合并从状态层透出 */
export {
  archiveResultOf,
  checkResultsOf,
  countScenes,
  ratioOf,
  resultOfCheck,
  scenarioStatus,
  sceneStatusOf,
  stepFailureOf,
  type ScenarioCounts
} from './regressionState';

/** 场景的检查类型条数 */
export function checkKindsOf(scene: RegressionScenarioView): {
  assertion: number;
  visual: number;
  interaction: number;
} {
  const kinds = { assertion: 0, visual: 0, interaction: 0 };
  for (const check of scene.checks) kinds[check.kind] += 1;
  return kinds;
}

/** 检查类型摘要 */
export function checkKindsText(scene: RegressionScenarioView): string {
  const kinds = checkKindsOf(scene);
  const parts: string[] = [];
  if (kinds.assertion > 0) parts.push('断言 ' + kinds.assertion);
  if (kinds.visual > 0) parts.push('视觉 ' + kinds.visual);
  if (kinds.interaction > 0) parts.push('交互 ' + kinds.interaction);
  return parts.join(' · ');
}

/** 来源文案 */
export function sourcesText(sources: RegressionScenarioView['sources']): string {
  if (sources.includes('live')) return '真实请求';
  if (sources.includes('replay'))
    return sources.includes('sample') ? '固定样本 + 样本回放' : '样本回放';
  if (sources.includes('flow')) return '真实会话';
  return '固定样本';
}

/** 一组来源的摘要 */
export function sourcesSummary(
  sources: readonly RegressionScenarioView['sources'][number][]
): string {
  const names: string[] = [];
  if (sources.includes('sample')) names.push('固定样本');
  if (sources.includes('replay')) names.push('样本回放');
  if (sources.includes('live')) names.push('真实请求');
  if (sources.includes('flow')) names.push('真实会话');
  return names.join(' + ');
}

/** 场景是否匹配搜索词 */
export function sceneMatches(scene: RegressionScenarioView, needle: string): boolean {
  const text = needle.trim().toLowerCase();
  if (text === '') return true;
  const haystack = [
    scene.label,
    scene.note,
    scene.moduleId,
    scene.moduleKey,
    moduleNameOf(scene),
    ...scene.checks.flatMap(check => [check.title, check.caseId])
  ];
  return haystack.some(item => item.toLowerCase().includes(text));
}

/** 一条交互用例最近一次结果 */
export function latestOf(
  caseId: string,
  records: readonly InteractionRecordView[]
): InteractionRecordView | undefined {
  return records.find(item => item.caseId === caseId);
}

/** 交互结果的状态 */
export function recordStatus(row: InteractionRecordView): RegressionStatus {
  return row.ok ? 'ok' : row.blocked ? 'blocked' : 'fail';
}

/** 卡片标题：去掉前缀，给基准场景一个可读说法 */
export function caseTitle(view: RegressionCaseView): string {
  if (view.category === 'replay' && view.label.endsWith('样本回放')) return '正常结果展示';
  if (view.category === 'live' && view.label.endsWith('真实请求')) return '核对上游返回结果';
  const prefix = view.groupId + ' · ';
  return view.label.startsWith(prefix) ? view.label.slice(prefix.length) : view.label;
}

/** 按业务组件聚合回放与真实请求 */
export function componentGroups(cases: readonly RegressionCaseView[]): {
  key: string;
  name: string;
  sub: string;
  cases: RegressionCaseView[];
}[] {
  return PREVIEW_VIEWS.flatMap(view => {
    const rows = cases.filter(
      item =>
        item.scope === 'component' &&
        item.groupId === view.kind &&
        (item.category === 'replay' || item.category === 'live')
    );
    return rows.length ? [{ key: view.kind, name: view.name, sub: view.kind, cases: rows }] : [];
  });
}

/** 报告行的最小形状 */
interface RegressionCatalogRow {
  /** 用例 ID */
  caseId: string;
  /** 结论 */
  status: RegressionStatus;
  /** 完成时间 */
  at: number;
}

/** 一条用例在页面上的状态：取最近一次交互结果或全量报告行 */
export function caseStatus(
  view: RegressionCaseView,
  records: readonly InteractionRecordView[],
  reportRows: readonly RegressionCatalogRow[]
): RegressionStatus {
  const report = reportRows.find(item => item.caseId === view.id);
  const record = latestOf(view.id, records);
  if (report === undefined) return record === undefined ? 'todo' : recordStatus(record);
  if (record === undefined) return report.status;
  return record.at >= report.at ? recordStatus(record) : report.status;
}

/** 一组用例的未通过条数 */
export function failingCount<T>(
  rows: readonly T[],
  statusOf: (item: T) => RegressionStatus
): number {
  return rows.filter(item => {
    const status = statusOf(item);
    return status === 'fail' || status === 'blocked';
  }).length;
}

/** 耗时文案 */
export function durationText(ms: number): string {
  if (!ms) return '—';
  return ms >= 1000 ? (ms / 1000).toFixed(2) + ' s' : ms + ' ms';
}

/** 时间文案 */
export function timeText(at: number): string {
  return new Date(at).toLocaleString('zh-CN', { hour12: false });
}
