/**
 * 回归用例派生
 *
 * 职责：给品类与状态文案、按业务组件或模板聚合、算卡片标题。
 * 边界：只读用例与结果，不执行、不取数。
 */
import type {
  InteractionRecordView,
  RegressionCaseView,
  RegressionCategory,
  RegressionResultView,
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

/** 一个聚合分组 */
export interface CaseGroupView {
  /** 聚合键 */
  key: string;
  /** 分组名 */
  name: string;
  /** 副标题 */
  sub: string;
  /** 组内用例 */
  cases: RegressionCaseView[];
}

/** 业务组件名 */
export function componentName(kind: string): string {
  return PREVIEW_VIEWS.find(item => item.kind === kind)?.name ?? kind;
}

/** 模板名 */
export function templateName(id: string): string {
  return TEMPLATE_PREVIEWS.find(item => item.id === id)?.name ?? id;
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
export function componentGroups(cases: readonly RegressionCaseView[]): CaseGroupView[] {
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

/** 按模板聚合交互用例 */
export function mockGroups(cases: readonly RegressionCaseView[]): CaseGroupView[] {
  return TEMPLATE_PREVIEWS.flatMap(view => {
    const rows = cases.filter(item => item.category === 'mock' && item.groupId === view.id);
    return rows.length ? [{ key: view.id, name: view.name, sub: view.id, cases: rows }] : [];
  });
}

/** 用户流程各自成组 */
export function flowGroups(cases: readonly RegressionCaseView[]): CaseGroupView[] {
  return cases
    .filter(item => item.category === 'flow')
    .map(item => ({ key: item.id, name: item.label, sub: '用户流程', cases: [item] }));
}

/** 一条用例在页面上的状态：取最近一次交互结果或全量报告行 */
export function caseStatus(
  view: RegressionCaseView,
  records: readonly InteractionRecordView[],
  reportRows: readonly RegressionResultView[]
): RegressionStatus {
  const report = reportRows.find(item => item.caseId === view.id);
  const record = latestOf(view.id, records);
  if (report === undefined) return record === undefined ? 'todo' : recordStatus(record);
  if (record === undefined) return report.status;
  return record.at >= report.at ? recordStatus(record) : report.status;
}

/** 一组用例的未通过条数 */
export function failingCount(
  rows: readonly RegressionCaseView[],
  statusOf: (view: RegressionCaseView) => RegressionStatus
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
