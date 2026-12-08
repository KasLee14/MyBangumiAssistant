/**
 * 用例执行器
 *
 * 职责：直调工具或按脚本跑完多轮对话，收集轨迹与指标后逐条断言。
 * 边界：不读磁盘、不注册工具；工具、上游回放与会话都由调用方注入。
 */
import type { Response as UndiciResponse } from 'undici';
import * as z from 'zod';

import type {
  EvalCaseView,
  EvalMetricRowView,
  EvalRunView,
  EvalStepView,
  EvalTurnResultView,
  TurnMetricsView
} from '@bgm/contract';

import type { BangumiClientOptions } from '../../bangumi/client.js';
import { BangumiClient, BangumiError } from '../../bangumi/index.js';
import { AutoProxyManager } from '../../bangumi/proxy.js';
import type { BangumiTool } from '../../contract/tool.js';
import { budgetRows } from './budgets.js';
import { runChecks, type CheckContext } from './checks.js';
import { FIXTURES } from './fixtures.js';

/** 执行选项：工具清单与是否允许打真实上游。 */
export interface EvalRunOptions {
  /** 工具清单，按名字查找 */
  tools: readonly BangumiTool[];
  /** 单条执行的墙钟上限 */
  timeoutMs: number;
  /**
   * 允许真实上游。
   *
   * check 链里传 false：没有回放的用例直接跳过，避免提交时依赖网络；
   * 手动或浮窗里传 true。
   */
  allowLive: boolean;
}

/** 一轮对话的结果：终态、轨迹、步骤与指标 */
export interface TurnOutcome {
  /** 本轮终态 */
  status: 'done' | 'aborted' | 'error';
  /** 本轮实际发生的工具调用序列 */
  calls: string[];
  /** 本轮步骤序列 */
  steps: EvalStepView[];
  /** 本轮助手正文全文；展示意图断言用 */
  text: string;
  /** 本轮指标；中断或出错时可能没有 */
  metrics?: TurnMetricsView;
}

/** 对话用例的执行者：由会话实现，执行器只拿结果。 */
export interface TurnRunner {
  /** 提交一轮并等本轮静默，返回本轮轨迹与指标 */
  runTurn(input: string): Promise<TurnOutcome>;
}

/** 默认超时：回放用例应该秒级返回，留足余量只为抓卡死。 */
const DEFAULT_TIMEOUT_MS = 15_000;

/** 真实上游共用一个代理判定实例：Windows 注册表只查一次。 */
let liveProxy: AutoProxyManager | undefined;

/** 取 live 模式的代理实例。 */
function liveProxyManager(): AutoProxyManager {
  liveProxy ??= new AutoProxyManager();
  return liveProxy;
}

/** 按路径找最长匹配；精确命中优先，避免 `/v0/subjects/1424` 抢走子路径。 */
function routeOf(name: string, pathname: string): { status: number; body: unknown } | undefined {
  const routes = FIXTURES[name];
  if (routes === undefined) return undefined;
  let best: { path: string; status?: number; body: unknown } | undefined;
  for (const route of routes) {
    if (pathname !== route.path && !pathname.startsWith(`${route.path}/`)) continue;
    if (best === undefined || route.path.length > best.path.length) best = route;
  }
  return best === undefined ? undefined : { status: best.status ?? 200, body: best.body };
}

/** 回放用的 fetch：命中路由就返回合成正文，未命中直接报错，避免静默打网络。 */
function fixtureFetch(name: string): NonNullable<BangumiClientOptions['fetchFn']> {
  return async (url: string) => {
    const pathname = new URL(url).pathname;
    const route = routeOf(name, pathname);
    if (route === undefined) {
      throw new Error(`回放 ${name} 没有覆盖 ${pathname}；先补 fixtures.ts 再跑。`);
    }
    return new Response(JSON.stringify(route.body), {
      status: route.status,
      headers: { 'content-type': 'application/json' }
    }) as unknown as UndiciResponse;
  };
}

/** 回放模式不查系统代理：数据不出网，也不需要 dispatcher。 */
function fixtureClient(name: string, timeoutMs: number): BangumiClient {
  return new BangumiClient({
    timeoutMs,
    fetchFn: fixtureFetch(name),
    proxyManager: new AutoProxyManager({ readWinProxy: async () => null })
  });
}

/**
 * 禁网客户端：没有回放数据、又不允许打真实上游时用它。
 *
 * 参数校验与互斥规则都在发请求之前抛错，因此这些用例照常能判定；一旦实现回归成
 * 「先请求再校验」，这里会得到 `BGM_NETWORK_ERROR`，用例反而会红——正是要抓的行为。
 */
function blockedClient(timeoutMs: number): BangumiClient {
  return new BangumiClient({
    timeoutMs,
    fetchFn: async url => {
      throw new Error(`该用例不应访问上游：${url}`);
    },
    proxyManager: new AutoProxyManager({ readWinProxy: async () => null })
  });
}

/** 错误对象 → 领域错误码；非领域错误统一记 `UNKNOWN`。 */
function codeOf(error: unknown): string {
  return error instanceof BangumiError ? error.code : 'UNKNOWN';
}

/** 把 zod 的校验问题压成一句可读文本。 */
function issuesOf(error: z.ZodError): string {
  return error.issues
    .map(issue => `${issue.path.join('.') || '(根)'}：${issue.message}`)
    .join('；');
}

/** 直调一个工具的用例：参数校验、执行、断言。 */
export async function runToolCase(
  def: EvalCaseView,
  options: EvalRunOptions
): Promise<EvalRunView> {
  const tool = options.tools.find(candidate => candidate.name === def.tool);
  if (tool === undefined) {
    return {
      caseId: def.id,
      title: def.title,
      mode: 'tool',
      status: 'error',
      durationMs: 0,
      turns: [],
      rows: [],
      checks: [],
      message: `工具清单里没有 ${def.tool ?? '(未指定)'}。`
    };
  }

  const parsed = z.object(tool.input).safeParse(def.args ?? {});
  const startedAt = Date.now();
  const calls: string[] = [];
  let resultKind: string | undefined;
  let errorCode: string | undefined;
  let payload: unknown;

  if (!parsed.success) {
    errorCode = 'INVALID_INPUT';
  } else {
    const client =
      def.fixture !== undefined
        ? fixtureClient(def.fixture, options.timeoutMs)
        : options.allowLive
          ? new BangumiClient({ timeoutMs: options.timeoutMs, proxyManager: liveProxyManager() })
          : blockedClient(options.timeoutMs);
    calls.push(tool.name);
    try {
      const value = await tool.execute(client, parsed.data, AbortSignal.timeout(options.timeoutMs));
      payload = value;
      const kind = (value as { kind?: unknown }).kind;
      if (typeof kind === 'string') resultKind = kind;
    } catch (error) {
      errorCode = codeOf(error);
      if (errorCode === 'UNKNOWN') {
        return {
          caseId: def.id,
          title: def.title,
          mode: 'tool',
          status: 'error',
          durationMs: Date.now() - startedAt,
          tool: tool.name,
          errorCode,
          turns: [],
          rows: [],
          checks: [],
          message: error instanceof Error ? error.message : String(error)
        };
      }
    } finally {
      await client.close().catch(() => undefined);
    }
  }

  const durationMs = Date.now() - startedAt;
  const context: CheckContext = {
    calls,
    durationMs,
    ...(resultKind === undefined ? {} : { resultKind }),
    ...(payload === undefined ? {} : { payload }),
    ...(errorCode === undefined ? {} : { errorCode })
  };
  const checks = runChecks(def.checks, context);
  return {
    caseId: def.id,
    title: def.title,
    mode: 'tool',
    status: checks.every(check => check.ok) ? 'pass' : 'fail',
    durationMs,
    tool: tool.name,
    turns: [],
    rows: [],
    ...(resultKind === undefined ? {} : { resultKind }),
    ...(errorCode === undefined ? {} : { errorCode }),
    ...(errorCode === 'INVALID_INPUT' && !parsed.success
      ? { message: issuesOf(parsed.error) }
      : {}),
    checks
  };
}

/** 从已完成的轮次里取指标；没有指标的轮次（中断、出错）跳过。 */
function metricsOf(turns: readonly EvalTurnResultView[]): TurnMetricsView[] {
  return turns
    .map(turn => turn.metrics)
    .filter((metrics): metrics is TurnMetricsView => metrics !== null);
}

/**
 * 对话用例：按脚本逐轮提交，每轮收一次指标，最后汇总验收。
 *
 * 任何一轮不是 `done`（中断或模型报错）就停止后续轮次——继续跑只会把错误叠在错误上，
 * 而且用户看到的是「脚本走完了」的假象。
 */
export async function runTurnCase(def: EvalCaseView, runner: TurnRunner): Promise<EvalRunView> {
  const inputs = def.turns ?? (def.input === undefined ? [] : [def.input]);
  const startedAt = Date.now();
  const turns: EvalTurnResultView[] = [];
  const calls: string[] = [];
  const texts: string[] = [];
  let interrupted = false;

  try {
    for (let index = 0; index < inputs.length; index += 1) {
      const input = inputs[index] ?? '';
      const outcome = await runner.runTurn(input);
      calls.push(...outcome.calls);
      texts.push(outcome.text);
      turns.push({
        index: index + 1,
        input,
        status: outcome.status,
        metrics: outcome.metrics ?? null,
        steps: outcome.steps
      });
      if (outcome.status !== 'done') {
        interrupted = true;
        break;
      }
    }
  } catch (error) {
    const rows = budgetRows(def.budgets, metricsOf(turns));
    return {
      caseId: def.id,
      title: def.title,
      mode: 'turn',
      status: 'error',
      durationMs: Date.now() - startedAt,
      turns,
      rows,
      checks: [],
      message: error instanceof Error ? error.message : String(error)
    };
  }

  const metrics = metricsOf(turns);
  const rows: EvalMetricRowView[] = budgetRows(def.budgets, metrics);
  const durationMs = Date.now() - startedAt;
  const checks = runChecks(def.checks, { calls, durationMs, text: texts.join('\n') });
  const passed = !interrupted && checks.every(check => check.ok) && rows.every(row => row.ok);
  const last = metrics.at(-1);
  return {
    caseId: def.id,
    title: def.title,
    mode: 'turn',
    status: interrupted ? 'error' : passed ? 'pass' : 'fail',
    durationMs,
    turns,
    rows,
    checks,
    ...(interrupted ? { message: `第 ${turns.length} 轮未正常结束，后续轮次未执行。` } : {}),
    ...(last === undefined ? {} : { metrics: last })
  };
}

/** 供调用方读取的超时默认值。 */
export const EVAL_TIMEOUT_MS = DEFAULT_TIMEOUT_MS;

/** 对话脚本的整条墙钟上限：给慢上游与多轮留余量。 */
export const EVAL_TURN_TIMEOUT_MS = 300_000;
