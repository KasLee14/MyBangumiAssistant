/**
 * 断言判定
 *
 * 职责：把一条断言与一次执行记录比出通过与否，并给出期望/实际文案。
 * 边界：只判定；不执行工具、不采集轨迹、不生成用例。
 */
import type { EvalCheckResultView, EvalCheckView } from '@bgm/contract';

import { CHECK_LABELS } from './cases.js';

/** 一次执行的判定输入：轨迹、结果与耗时。 */
export interface CheckContext {
  /** 实际发生的工具调用序列 */
  calls: readonly string[];
  /** 结果种类 */
  resultKind?: string;
  /** 结果载荷；按路径取值用 */
  payload?: unknown;
  /** 错误码 */
  errorCode?: string;
  /** 执行耗时 */
  durationMs: number;
  /** 助手正文全文；展示意图断言用 */
  text?: string;
}

/** 按点分路径取值；`data.0.name` 同时支持对象键与数组下标。 */
export function pick(value: unknown, path: string): unknown {
  let cursor: unknown = value;
  for (const key of path.split('.')) {
    if (cursor === null || cursor === undefined) return undefined;
    if (Array.isArray(cursor)) {
      const index = Number(key);
      if (!Number.isInteger(index) || index < 0) return undefined;
      cursor = cursor[index];
      continue;
    }
    if (typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[key];
  }
  return cursor;
}

/** 把任意取值压成一行可读文本；对象给 JSON，缺失给「缺失」。 */
function show(value: unknown): string {
  if (value === undefined) return '缺失';
  if (value === null) return 'null';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return '无法序列化';
  }
}

/** 展示标记：只取意图名，参数不参与判定 */
const SHOW_TOKEN = /\[\[show:([a-z][a-z-]*)/gu;

/** 回答里出现过的展示意图 */
function intentsOf(text: string | undefined): string[] {
  if (text === undefined) return [];
  return [...text.matchAll(SHOW_TOKEN)].map(match => match[1] ?? '');
}

/** 相邻重复：同一工具连续出现两次，通常意味着重试环。 */
function hasAdjacentRepeat(calls: readonly string[]): boolean {
  for (let index = 1; index < calls.length; index += 1) {
    if (calls[index] === calls[index - 1]) return true;
  }
  return false;
}

/** 判定一条断言。 */
function judge(
  check: EvalCheckView,
  context: CheckContext
): { ok: boolean; expected: string; actual: string } {
  const wanted = check.value ?? '';
  switch (check.type) {
    case 'tool-used':
      return {
        ok: context.calls.includes(wanted),
        expected: `调用 ${wanted}`,
        actual: context.calls.length > 0 ? context.calls.join(' → ') : '没有工具调用'
      };
    case 'tool-not-used':
      return {
        ok: !context.calls.includes(wanted),
        expected: `不调用 ${wanted}`,
        actual: context.calls.length > 0 ? context.calls.join(' → ') : '没有工具调用'
      };
    case 'tool-count': {
      const max = check.max ?? 0;
      return {
        ok: context.calls.length <= max,
        expected: `不超过 ${max} 次`,
        actual: `${context.calls.length} 次`
      };
    }
    case 'result-kind':
      return {
        ok: context.resultKind === wanted,
        expected: wanted,
        actual: context.resultKind ?? '没有返回结果'
      };
    case 'result-contains': {
      const actual = pick(context.payload, check.path ?? '');
      return {
        ok: show(actual) === wanted,
        expected: `${check.path ?? ''} = ${wanted}`,
        actual: check.path === undefined ? '断言缺少路径' : show(actual)
      };
    }
    case 'error-code':
      return {
        ok: context.errorCode === wanted,
        expected: wanted,
        actual: context.errorCode ?? '没有报错'
      };
    case 'duration-ms': {
      const max = check.max ?? 0;
      return {
        ok: context.durationMs <= max,
        expected: `不超过 ${max}ms`,
        actual: `${Math.round(context.durationMs)}ms`
      };
    }
    case 'no-duplicate':
      return {
        ok: !hasAdjacentRepeat(context.calls),
        expected: '没有相邻重复调用',
        actual: hasAdjacentRepeat(context.calls) ? context.calls.join(' → ') : '没有重复'
      };
    case 'show-intent': {
      const found = intentsOf(context.text);
      return {
        ok: found.includes(wanted),
        expected: `出现展示意图 ${wanted}`,
        actual: found.length > 0 ? found.join('、') : '没有展示标记'
      };
    }
    default:
      return { ok: false, expected: '已知的断言类型', actual: `未知类型 ${String(check.type)}` };
  }
}

/** 逐条判定；结果顺序与用例里写的顺序一致。 */
export function runChecks(
  checks: readonly EvalCheckView[],
  context: CheckContext
): EvalCheckResultView[] {
  return checks.map(check => {
    const outcome = judge(check, context);
    return {
      type: check.type,
      label: CHECK_LABELS[check.type],
      ok: outcome.ok,
      expected: outcome.expected,
      actual: outcome.actual
    };
  });
}
