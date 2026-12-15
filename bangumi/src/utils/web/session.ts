import type { AgentMessage, ThinkingLevel } from '@earendil-works/pi-agent-core';
import type { Api, AssistantMessage, Model } from '@earendil-works/pi-ai';
import {
  SessionManager,
  type AgentSession,
  type AgentSessionEvent,
  type AgentSessionRuntime
} from '@earendil-works/pi-coding-agent';
import * as z from 'zod';

import {
  blocksFromContent,
  blocksFromMessage,
  hasRenderableBlock,
  reasoningTextFrom,
  REGRESSION_INPUTS,
  RESULT_SPECS,
  toolCallsFrom
} from '@bgm/contract';
import type {
  AssistantTimingView,
  ChatScalarsView,
  ChatStateView,
  CommandOptionView,
  CommandsView,
  ContextUsageView,
  EvalProgressView,
  EvalRunView,
  MessageBlock,
  SessionOptionView,
  SessionsView,
  ThinkingLevelName,
  ThinkingView,
  TokenUsageView,
  ToolItemView,
  ToolResultView,
  TranscriptItemView,
  TurnItemView,
  TurnUsageView
} from '@bgm/contract';

import { BangumiClient } from '../bangumi/index.js';
import type { BangumiTool } from '../contract/tool.js';
import { AppError, assistantErrorDiagnostic, type ErrorDiagnostic } from '../error/index.js';
import { AutoProxyManager } from '../proxy/index.js';
import { credentialValues, redact, sessionDisplayName } from '../text/index.js';
import { exceptionErrorView } from './error-view.js';
import {
  EVAL_CASES,
  EVAL_TIMEOUT_MS,
  EVAL_TURN_TIMEOUT_MS,
  runToolCase,
  runTurnCase,
  toView,
  type TurnOutcome
} from './eval/index.js';
import { stepsOf } from './eval/steps.js';
import { turnMetrics } from './metrics.js';
import { estimateCny } from './pricing.js';
import {
  generateSuggestions,
  shouldSuggest,
  SUGGEST_TIMEOUT_MS,
  type SuggestGenerator,
  type SuggestRequest
} from './suggest.js';
import { toolArgsText, toolFamily, toolOutcome, toolSummary, toolTitle } from './tool-view.js';

/**
 * Pi 会话事件的类型标识，取自 `AgentSessionEvent` 的判别字段 `type`。
 *
 * 取值由 Pi 定义，必须与 `AgentSessionEvent["type"]` 逐字一致；收成枚举只是为了让
 * `handleEvent` 的 `switch` 有一个可读、可跳转的名字，并给每个事件记一句「本会话
 * 拿它做什么」。枚举成员与字面量联合可以直接比较，因此 `switch` 的收窄不受影响。
 *
 * 这里只列出本会话真正关心的事件。Pi 还会发出 `turn_end`、`queue_update`、
 * `entry_appended`、`thinking_level_changed`、`summarization_retry_*` 等事件，
 * 它们不影响浏览器视图，统一落到 `switch` 的 `default` 分支被忽略。
 */
enum AgentSessionEventType {
  /** 一轮 agent 循环开始：置忙、复位取消标记并记录开始时间。 */
  AgentStart = 'agent_start',
  /**
   * 子轮（一次模型响应 + 它触发的工具调用）开始。
   *
   * 它是**步序号**的来源：一个用户回合里模型可能因为工具结果而多次响应，前端据此把同一
   * 回合内的多段过程与正文排到正确位置（`step`）。`turn_end` 不参与视图——工具结果已经由
   * `tool_execution_end` 落到条目上，重复处理只会多出一个真相，因此这里不列它。
   */
  TurnStart = 'turn_start',
  /** 新消息写入会话：本轮输入已回显时跳过 user 消息，避免出现重复条目。 */
  MessageStart = 'message_start',
  /** 助手消息的流式增量：从 `partial.content` 投影出流式内容块，不产生会话条目。 */
  MessageUpdate = 'message_update',
  /** 一条消息结束：助手消息在此把内容块落成条目，并处理 error / aborted 两种停止原因。 */
  MessageEnd = 'message_end',
  /** 工具开始执行：新建一条「进行中」的活动条目，并按 toolCallId 登记。 */
  ToolExecutionStart = 'tool_execution_start',
  /** 工具执行结束：补齐最终状态与细节，随后从活动表中移除。 */
  ToolExecutionEnd = 'tool_execution_end',
  /** 一轮 agent 结束：解除忙碌状态并重算 token 用量。 */
  AgentEnd = 'agent_end',
  /** 会话彻底静默（重试与压缩都已结束）：复位状态。 */
  AgentSettled = 'agent_settled',
  /** 开始压缩上下文：手动压缩与自动压缩给出不同提示。 */
  CompactionStart = 'compaction_start',
  /** 压缩结束：按失败、中止、成功三种结果分别提示。 */
  CompactionEnd = 'compaction_end',
  /** 自动重试开始：提示当前是第几次重试。 */
  AutoRetryStart = 'auto_retry_start',
  /** 自动重试结束：按成败给出对应提示。 */
  AutoRetryEnd = 'auto_retry_end'
}

/**
 * 思考强度的中文展示名。
 *
 * 文案在宿主侧生成（浏览器只渲染下发的 label），这样级别名的含义只有一处定义；
 * 浏览器仍会并列显示 Pi 的原始级别名，便于与文档和 `settings.json` 对齐。
 */
const THINKING_LABELS: Record<ThinkingLevelName, string> = {
  off: '关闭',
  minimal: '极简',
  low: '低',
  medium: '中',
  high: '高',
  xhigh: '极高',
  max: '最高'
};

/** 联合类型上逐成员去掉 `version`，让调用点只描述内容，版本由 push 维护。 */
type WithoutVersion<T> = T extends unknown ? Omit<T, 'version'> : never;

function messageText(message: AgentMessage): string {
  if (message.role === 'user') {
    return typeof message.content === 'string'
      ? message.content
      : message.content
          .filter(part => part.type === 'text')
          .map(part => part.text)
          .join('');
  }
  if (message.role === 'assistant') {
    return message.content
      .filter(part => part.type === 'text')
      .map(part => part.text)
      .join('');
  }
  if (message.role === 'toolResult') {
    return message.content
      .filter(part => part.type === 'text')
      .map(part => part.text)
      .join('');
  }
  return '';
}

/** 空用量：回合开始时复位，随后累加各步的 `usage`。 */
function emptyUsage(): TurnUsageView {
  return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, cost: 0 };
}

function finite(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/**
 * 把一步的用量累加到回合合计上。
 *
 * Pi 的 `Usage` 按**步**（一次模型响应）上报，而界面要的是「这一轮用了多少」——一个用户
 * 回合可能包含多次模型响应，所以必须累加而不是取最后一个。口径与 `TokenUsageView` 保持一致：
 * `total` 取提供方的 `totalTokens`，`cost` 取价目表算出的总额，`reasoning` 只在提供方
 * 报告时累加（它是 `output` 的子集，因此不并入 `total`）。
 */
function addUsage(target: TurnUsageView, message: AssistantMessage): void {
  const usage = message.usage;
  if (usage === null || typeof usage !== 'object') return;
  const value = usage;
  const price = estimateCny(message);
  if (price === undefined) delete target.estimatedCny;
  else if (!target.modelRequests || target.estimatedCny !== undefined)
    target.estimatedCny = (target.estimatedCny ?? 0) + price;
  target.modelRequests = (target.modelRequests ?? 0) + 1;
  target.toolCalls =
    (target.toolCalls ?? 0) + message.content.filter(c => c.type === 'toolCall').length;
  target.input += finite(value.input);
  target.output += finite(value.output);
  target.cacheRead += finite(value.cacheRead);
  target.cacheWrite += finite(value.cacheWrite);
  target.total += finite(value.totalTokens);
  target.cost += finite(value.cost?.total);
  const reasoning = finite('reasoning' in value ? value.reasoning : undefined);
  if (reasoning > 0) target.reasoning = (target.reasoning ?? 0) + reasoning;
}

/** 单步用量视图；提供方没给用量（或全为 0）时返回 undefined，浏览器据此不显示这一项。 */
function usageView(message: AssistantMessage): TurnUsageView | undefined {
  const usage = message.usage;
  if (usage === null || typeof usage !== 'object') return undefined;
  const target = emptyUsage();
  addUsage(target, message);
  return target.total > 0 ? target : undefined;
}

/** 会话装配入参：一个 Pi 运行时 + 它落盘所需的两个目录。 */
export interface WebSessionOptions {
  runtime: AgentSessionRuntime;
  cwd: string;
  sessionDir: string;
  /** 追问推荐生成器；可注入离线实现 */
  generateSuggestions?: SuggestGenerator;
  /** 工具清单：评估器直调工具时用；不参与对话循环 */
  evalTools?: readonly BangumiTool[];
}

/**
 * 浏览器侧的会话状态。
 *
 * 会话与工具循环完全由 Pi 拥有；这里只做两件事：把 Pi 的事件与消息映射成
 * 浏览器视图，以及把浏览器的命令落到 Pi 的会话 API 上。浏览器从不参与授权
 * 判定，也不接触会话文件与密钥。
 */
export class WebSession {
  private readonly runtime: AgentSessionRuntime;
  private readonly cwd: string;
  private readonly sessionDir: string;
  /** 追问推荐的生成器 */
  private readonly suggestFactory: SuggestGenerator;
  /** 本轮是否生成追问推荐 */
  private suggestEnabled = true;
  /** 推荐代数：开新轮或切会话即作废旧结果 */
  private suggestGeneration = 0;
  /** 在飞的推荐请求 */
  private suggestController: AbortController | undefined;
  /** 工具清单：评估器直调工具时的查找表 */
  private readonly evalTools: readonly BangumiTool[];
  /** 整轮评估的等待者：`agent_settled` 或多个失败出口各问一次 */
  private turnWaiter: (() => void) | undefined;
  /**
   * 当前评估的进度快照。
   *
   * 弹窗在执行中轮询它：每轮结束就多一块已完成的结果，不必等整套脚本跑完。
   */
  private evalProgress: EvalProgressView = { caseId: null, running: false, turns: [] };

  private items: TranscriptItemView[] = [];
  private nextItemId = 1;
  private readonly hostDiagnosticIds = new Set<string>();
  /** 进行中的工具条目：结束时原地更新同一个对象并递增版本。 */
  private readonly activities = new Map<string, ToolItemView>();
  /**
   * 轮次与步序号。
   *
   * `currentTurn` 是**用户回合**（一次提交，对应前端的一个轮次分组）；`currentStep` 是该回合内
   * 第几次模型响应（由 Pi 的 `turn_start` 驱动）。浏览器只读这两个数，不再按 user 条目猜轮次。
   */
  private currentTurn = 0;
  private currentStep = 0;
  /** 已发出的轮次条目，按回合号索引；回合结束时原地补齐状态、计数与用量。 */
  private readonly turnItems = new Map<number, TurnItemView>();
  /** 当前回合的用量累计：Pi 的 `usage` 按步上报，回合级要自己加。 */
  private turnUsage: TurnUsageView = emptyUsage();
  /** 当前回合的终态；`message_end` 的停止原因会把它改成 aborted / error。 */
  private turnStatus: TurnItemView['status'] = 'completed';
  /** 当前步的时序：用于首 token 延迟与解码耗时。 */
  private stepStartedAt = 0;
  private firstTokenTime = 0;
  /** 当前思考段落的开始时间（`thinking_delta` 首次到达时记录）。 */
  private thinkingStartedAt = 0;
  private readonly listeners = new Set<() => void>();
  private unsubscribe: (() => void) | undefined;
  /** 标题写入后刷新会话列表的延时器。 */
  private readonly titleRefreshTimers = new Set<ReturnType<typeof setTimeout>>();

  private busy = false;
  private cancelling = false;
  private startedAt = 0;
  private status = '';
  private liveBlocks: MessageBlock[] = [];
  private liveThinking = '';
  /**
   * 本会话累计 token 消耗与当前上下文占用的缓存。
   *
   * `getSessionStats()` 与 `getContextUsage()` 都要遍历会话条目并构建一次投影，
   * 而状态帧按帧下发、流式期间非常频繁，因此只在会话绑定与轮次结束时重算，其余
   * 时候沿用上一次的结果：流式过程中的数字停在上一轮结束时的值。
   */
  private tokenUsage: TokenUsageView | null = null;
  private contextUsage: ContextUsageView | null = null;

  /** 本轮输入是否已经回显，用于避免真实 user 消息重复出现。 */
  private echoPending = false;
  /**
   * 回显代数：每提交一次递增。
   *
   * 评估用例会连着提交多轮，上一轮 `prompt` 的 `finally` 可能在下一轮 `submit` 之后才跑；
   * 只用一个布尔会把下一轮刚设的标记清掉，于是第二条 user 消息又落一遍条目。
   */
  private echoGeneration = 0;

  constructor(options: WebSessionOptions) {
    this.runtime = options.runtime;
    this.cwd = options.cwd;
    this.sessionDir = options.sessionDir;
    this.suggestFactory = options.generateSuggestions ?? generateSuggestions;
    this.evalTools = options.evalTools ?? [];
  }

  /** 订阅事件并载入当前会话的历史。 */
  async start(): Promise<void> {
    this.runtime.setRebindSession(async () => {
      this.bind();
    });
    this.bind();
    this.emit();
  }

  /**
   * 切换会话后 Pi 会重建 AgentSession，事件订阅必须跟着换。
   *
   * 这里不重绑扩展的 `uiContext`：扩展只用 Pi 自己的无界面绑定，浏览器不需要伪造
   * 一个终端主题。
   */
  private bind(): void {
    this.unsubscribe?.();
    this.unsubscribe = this.runtime.session.subscribe(this.handleEvent);
    this.suggestGeneration += 1;
    this.suggestController?.abort();
    this.suggestController = undefined;
    this.activities.clear();
    this.turnItems.clear();
    this.liveBlocks = [];
    this.liveThinking = '';
    this.currentTurn = 0;
    this.currentStep = 0;
    this.stepStartedAt = 0;
    this.firstTokenTime = 0;
    this.thinkingStartedAt = 0;
    this.echoPending = false;
    this.rebuild();
    // 切换会话后重新取一次累计：新会话自己的历史也算进来，不残留上一个会话的数字。
    this.recomputeTokenUsage();
    this.emit();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  /** 标题写入后，稍后重发一次会话列表。 */
  private scheduleTitleRefresh(): void {
    for (const delay of [800, 2500]) {
      const timer = setTimeout(() => {
        this.titleRefreshTimers.delete(timer);
        this.emit();
      }, delay);
      timer.unref();
      this.titleRefreshTimers.add(timer);
    }
  }

  snapshot(): ChatStateView {
    return { ...this.scalars(), items: [...this.items] };
  }

  get id(): string {
    return this.runtime.session.sessionId;
  }
  get file(): string | undefined {
    return this.runtime.session.sessionFile;
  }

  /**
   * 会话是否还是草稿：浏览器既没有条目，Pi 也没有消息。
   *
   * 文件路径在 `SessionManager.newSession` 时就已经存在，但文件要到第一条记录才落盘，
   * 所以不能拿路径判断；两侧都没有内容才是“还没发送过”的唯一口径。
   */
  get blank(): boolean {
    return this.items.length === 0 && this.runtime.session.messages.length === 0;
  }

  /** 列表摘要不复制正在增长的会话正文。 */
  summary(): SessionOptionView {
    const session = this.runtime.session;
    const firstUser = this.items.find(item => item.kind === 'user');
    return {
      id: this.id,
      path: this.file ?? '',
      name: sessionDisplayName(
        session.sessionName,
        firstUser?.kind === 'user' ? firstUser.text : ''
      ),
      modified: new Date(
        this.startedAt ||
          session.sessionManager.getLeafEntry()?.timestamp ||
          session.sessionManager.getHeader()?.timestamp ||
          Date.now()
      ).toISOString(),
      messageCount: session.messages.filter(
        message => message.role === 'user' || message.role === 'assistant'
      ).length,
      current: false,
      busy: this.busy,
      blank: this.blank
    };
  }

  notifySettingsChange(): void {
    this.emit();
  }

  private scalars(): ChatScalarsView {
    const session = this.runtime.session;
    const model = session.model;
    return {
      ready: true,
      busy: this.busy,
      cancelling: this.cancelling,
      startedAt: this.startedAt,
      status: this.status,
      modelLabel: model ? `${model.provider}/${model.id}` : '',
      sessionId: session.sessionId,
      sessionName: session.sessionName ?? '',
      thinking: this.thinking(session),
      tokenUsage: this.tokenUsage,
      contextUsage: this.contextUsage,
      liveContent: this.liveBlocks,
      liveThinking: this.liveThinking
    };
  }

  /**
   * 思考强度视图。
   *
   * 级别清单与「是否支持思考」都问 Pi，浏览器不维护副本：非推理模型只支持
   * `off`，`xhigh`/`max` 还要模型显式声明映射。未选择模型时给空值，浏览器据此
   * 置灰入口，而不是让人点开一个没有意义的菜单。
   *
   * 还没有可用模型（没配凭据）时，Pi 会挂一个 provider/id 都是 `unknown` 的占位
   * 模型；那不算「选了模型」，否则界面会把它说成「当前模型不支持思考」，而真正
   * 的原因是凭据还没配置。
   */
  private thinking(session: AgentSession): ThinkingView {
    const label = (level: ThinkingLevel): string => THINKING_LABELS[level];
    const model = session.model;
    const placeholder = model?.provider === 'unknown' && model.id === 'unknown';
    if (model === undefined || placeholder)
      return { current: '', currentLabel: '', available: [], supported: false };
    const current = session.thinkingLevel;
    return {
      current,
      currentLabel: label(current),
      available: session.getAvailableThinkingLevels().map(level => ({
        level: level,
        label: label(level)
      })),
      supported: session.supportsThinking()
    };
  }

  /**
   * 重新读取本会话的累计 token 消耗与当前上下文占用。
   *
   * 数字全部来自 Pi：累计值取 `getSessionStats()`（按会话条目聚合，包含已经被
   * 压缩掉的历史与全部工具轮次），上下文占用取 `getContextUsage()`。缓存命中率
   * 沿用 Pi 自己终端底栏的口径 `cacheRead / (input + cacheRead + cacheWrite)`，
   * 累计全会话；成本收成六位小数，避免浮点累加出来一串尾数。
   */
  private recomputeTokenUsage(): void {
    try {
      const stats = this.runtime.session.getSessionStats();
      // 没有任何消耗时下发 null：底栏据此不渲染胶囊，而不是显示一个「0 tok」。
      if (stats.tokens.total === 0 && stats.cost === 0) {
        this.tokenUsage = null;
      } else {
        const promptTokens = stats.tokens.input + stats.tokens.cacheRead + stats.tokens.cacheWrite;
        const priced = emptyUsage();
        for (const entry of this.runtime.session.sessionManager.getEntries()) {
          if (entry.type === 'message' && entry.message.role === 'assistant')
            addUsage(priced, entry.message);
        }
        this.tokenUsage = {
          modelRequests: stats.assistantMessages,
          toolCalls: stats.toolCalls,
          ...(priced.estimatedCny !== undefined && priced.total === stats.tokens.total
            ? { estimatedCny: priced.estimatedCny }
            : {}),
          input: stats.tokens.input,
          output: stats.tokens.output,
          cacheRead: stats.tokens.cacheRead,
          cacheWrite: stats.tokens.cacheWrite,
          total: stats.tokens.total,
          cost: Number(stats.cost.toFixed(6)),
          cacheHitPercent:
            promptTokens > 0
              ? Number(((stats.tokens.cacheRead / promptTokens) * 100).toFixed(1))
              : null
        };
      }
      // 上下文占用是另一个数：压缩后会变小，压缩后到下次响应之间 Pi 给不出值。
      const context = this.runtime.session.getContextUsage();
      this.contextUsage =
        context === undefined || context.tokens === null || context.percent === null
          ? null
          : {
              tokens: context.tokens,
              contextWindow: context.contextWindow,
              percent: Number(context.percent.toFixed(1))
            };
    } catch {
      // 统计失败不该影响对话本身：保持上一次的数字，浏览器只在流式期间短暂看到旧值。
    }
  }

  /** 追加条目并补上初始版本号；`version` 只由这里与原地更新处维护。 */
  private push(item: WithoutVersion<TranscriptItemView>): TranscriptItemView {
    const stored = { ...item, version: 1 };
    this.items.push(stored);
    return stored;
  }

  /**
   * 开一个用户回合：递增回合号、复位步序号与用量，并发出轮次条目。
   *
   * 轮次条目本身不承载内容，它是**边界标记**——浏览器按它切分轮次，并从它取耗时与计数，
   * 于是前端不再需要「按 user 条目猜轮次」这条规则。
   */
  private openTurn(startedAt = Date.now()): void {
    this.suggestGeneration += 1;
    this.suggestController?.abort();
    this.clearSuggestions();
    this.currentTurn += 1;
    this.currentStep = 0;
    this.turnUsage = emptyUsage();
    this.turnStatus = 'completed';
    this.stepStartedAt = 0;
    this.firstTokenTime = 0;
    this.thinkingStartedAt = 0;
    const item = this.push({
      id: this.nextItemId++,
      kind: 'turn',
      turn: this.currentTurn,
      startedAt,
      endedAt: 0,
      status: 'open',
      messageCount: 0,
      toolCallCount: 0
    }) as TurnItemView;
    this.turnItems.set(this.currentTurn, item);
  }

  /** 关一个用户回合：补齐结束时间、终态、累计用量与分段指标。 */
  private closeTurn(status: TurnItemView['status'], endedAt = Date.now()): void {
    const item = this.turnItems.get(this.currentTurn);
    if (item === undefined) return;
    item.endedAt = endedAt;
    item.status = status;
    item.usage = { ...this.turnUsage };
    // 指标只在收尾算一次：进行中的轮次时长还在增长，逐帧重算等于每帧遍历全部条目。
    item.metrics = turnMetrics(this.items, item);
    item.version += 1;
  }

  /**
   * 把当前这段思考落成条目。
   *
   * 流式期思考走标量 `liveThinking`（不进条目：它每帧都在长，落条目只会让增量帧与条目
   * 同时承载同一事实）；一条助手消息结束时它不再是「正在长的那一份」，此时才落条目——
   * 于是历史里也有思考，而不只是产生它的那一轮能看到。
   */
  private flushReasoning(endedAt: number): void {
    const text = this.liveThinking.trim();
    const startedAt = this.thinkingStartedAt;
    this.liveThinking = '';
    this.thinkingStartedAt = 0;
    if (!text) return;
    this.push({
      id: this.nextItemId++,
      kind: 'reasoning',
      turn: this.currentTurn,
      step: this.currentStep || 1,
      text,
      state: 'done',
      startedAt: startedAt || endedAt,
      endedAt
    });
  }

  /** 记一次助手消息（步）与一次工具调用，用于轮控制行的计数。 */
  private noteAssistantStep(): void {
    const item = this.turnItems.get(this.currentTurn);
    if (item === undefined) return;
    item.messageCount += 1;
    item.version += 1;
  }

  private noteToolCall(): void {
    const item = this.turnItems.get(this.currentTurn);
    if (item === undefined) return;
    item.toolCallCount += 1;
    item.version += 1;
  }

  private accumulateUsage(usage: AssistantMessage): void {
    addUsage(this.turnUsage, usage);
  }

  /** 结果文本一律过一遍凭据脱敏：工具输出可能回显请求里带的密钥。 */
  private sanitizeResult(view: ToolResultView): ToolResultView {
    const secrets = credentialValues();
    return {
      blocks: view.blocks,
      isError: view.isError,
      ...(view.text === undefined ? {} : { text: redact(view.text, secrets) }),
      ...(view.errorText === undefined ? {} : { errorText: redact(view.errorText, secrets) }),
      ...(view.truncated === undefined ? {} : { truncated: view.truncated }),
      // 结构化载荷原样透传：不做深度脱敏的前提见 `tool-view.ts` 的 `toolOutcome`。
      ...(view.data === undefined ? {} : { data: view.data })
    };
  }

  /** 追加一条面向用户的提示并立即推送：设置类操作的结果走这条路径回到浏览器。 */
  pushNotice(text: string, kind: 'notice' | 'error' = 'notice'): void {
    this.push({ id: this.nextItemId++, kind, text });
    this.emit();
  }

  /** 清空所有已结束轮次的推荐 */
  private clearSuggestions(): void {
    for (const item of this.turnItems.values()) {
      if (item.suggestions === undefined || item.suggestions.length === 0) continue;
      item.suggestions = [];
      item.version += 1;
    }
  }

  /** 取某轮最后一条助手正文 */
  private answerTextOf(turn: number): string {
    for (let index = this.items.length - 1; index >= 0; index -= 1) {
      const item = this.items[index];
      if (item?.kind !== 'assistant' || item.turn !== turn) continue;
      const text = item.content
        .filter((block): block is Extract<typeof block, { type: 'text' }> => block.type === 'text')
        .map(block => block.text)
        .join('')
        .trim();
      if (text !== '') return text;
    }
    return '';
  }

  /** 取某轮的工具调用摘要 */
  private toolHintsOf(turn: number): string[] {
    const hints: string[] = [];
    for (const item of this.items) {
      if (item.kind !== 'tool' || item.turn !== turn) continue;
      const hint = `${item.title} ${item.summary}`.trim();
      if (hint !== '' && !hints.includes(hint)) hints.push(hint);
    }
    return hints;
  }

  /** 取最近一条用户问题 */
  private lastQuestion(): string {
    for (let index = this.items.length - 1; index >= 0; index -= 1) {
      const item = this.items[index];
      if (item?.kind === 'user') return item.text.trim();
    }
    return '';
  }

  /** 取本轮之前的两条用户问题 */
  private recentQuestions(): string[] {
    const texts: string[] = [];
    let seen = 0;
    for (let index = this.items.length - 1; index >= 0; index -= 1) {
      const item = this.items[index];
      if (item?.kind !== 'user') continue;
      seen += 1;
      if (seen === 1) continue;
      texts.unshift(item.text.trim());
      if (texts.length >= 2) break;
    }
    return texts;
  }

  /** 取会话首条用户问题 */
  private topic(): string {
    for (const item of this.items) {
      if (item.kind === 'user') return item.text.trim();
    }
    return '';
  }

  /** 一轮结束后请求一次追问推荐 */
  private requestSuggestions(): void {
    const turn = this.currentTurn;
    const item = this.turnItems.get(turn);
    if (item === undefined) return;
    const model = this.runtime.session.model;
    if (model === undefined) return;
    const answer = this.answerTextOf(turn);
    if (
      !shouldSuggest({
        enabled: this.suggestEnabled,
        status: item.status,
        answerChars: answer.length,
        modelUsable: model.provider !== 'unknown'
      })
    )
      return;
    const question = this.lastQuestion();
    if (question === '') return;
    const generation = this.suggestGeneration;
    const controller = new AbortController();
    this.suggestController = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(SUGGEST_TIMEOUT_MS)]);
    const request: SuggestRequest = {
      topic: this.topic(),
      question,
      answer,
      tools: this.toolHintsOf(turn),
      recent: this.recentQuestions(),
      signal
    };
    void this.suggestFactory(request, model as Model<Api>, this.runtime.session.modelRuntime)
      .then(items => {
        if (signal.aborted || generation !== this.suggestGeneration) return;
        const target = this.turnItems.get(turn);
        if (target === undefined) return;
        if (target.suggestions !== undefined && target.suggestions.length > 0) return;
        target.suggestions = items;
        target.version += 1;
        this.emit();
      })
      .catch(() => {
        // 推荐是附加能力，失败不打扰。
      })
      .finally(() => {
        if (this.suggestController === controller) this.suggestController = undefined;
      });
  }

  /**
   * 会话切换后按当前分支的有效上下文重建条目，浏览器不需要理解 Pi 的存储格式。
   *
   * 条目编号在本运行时内递增；服务端按会话 ID 判定切换并整体下发。
   */
  private rebuild(): void {
    this.items = [];
    this.hostDiagnosticIds.clear();
    this.turnItems.clear();
    this.currentTurn = 0;
    this.currentStep = 0;
    this.turnUsage = emptyUsage();
    this.turnStatus = 'completed';
    this.liveThinking = '';
    this.thinkingStartedAt = 0;
    /**
     * 工具调用头（`callId` → 条目），供随后的 `toolResult` 消息配对补齐。
     *
     * 历史里调用头在 assistant 消息的 `toolCall` 块上、结果在独立的 `toolResult` 消息上，
     * 两者靠 `toolCallId` 配对——这是重建过程区的唯一依据。
     */
    const calls = new Map<string, ToolItemView>();
    /** 关掉当前回合：历史里没有回合结束事件，用「下一条消息的时间」当结束时间。 */
    const close = (endedAt: number, status: TurnItemView['status'] = this.turnStatus): void => {
      if (this.currentTurn === 0) return;
      this.closeTurn(status, endedAt);
    };
    const stamp = (value: unknown): number => {
      const time = typeof value === 'string' ? Date.parse(value) : NaN;
      return Number.isFinite(time) ? time : Date.now();
    };
    /**
     * 已知的最后一条消息时间。
     *
     * 历史里没有回合结束事件，所以**最后一轮**的结束时间只能取这个值——不能用 `Date.now()`：
     * 会话可能是几天前产生的，那样算出来的「用时」会是几十小时（实测 3 天前的会话显示
     * 「用时 86 小时 36 分」）。中间那些轮次用「下一条消息的时间」封口，不受影响。
     */
    let lastTimestamp = 0;

    for (const entry of this.runtime.session.sessionManager.buildContextEntries()) {
      const at = stamp(entry.timestamp);
      if (at > lastTimestamp) lastTimestamp = at;
      if (entry.type !== 'message') continue;
      const message = entry.message;
      if (message.role === 'user') {
        const text = messageText(message);
        if (!text.trim()) continue;
        // 落盘条目没有轮次字段（`SessionEntryBase` 只有 id/parentId/timestamp），所以历史
        // 轮次只能**推导**：一条 user 消息开启一个用户回合。规则与实时路径（Pi 的
        // `agent_start`）一致，于是新旧轮次在界面上同构。
        close(at);
        this.openTurn(at);
        this.push({ id: this.nextItemId++, kind: 'user', text });
        continue;
      }
      if (message.role === 'assistant') {
        // 历史里没有 `turn_start`，步序号按「该回合内第几条 assistant 消息」推导。
        this.currentStep += 1;
        const reasoning = reasoningTextFrom(message.content);
        if (reasoning)
          this.push({
            id: this.nextItemId++,
            kind: 'reasoning',
            turn: this.currentTurn,
            step: this.currentStep,
            text: reasoning,
            state: 'done',
            startedAt: at,
            endedAt: at
          });
        for (const call of toolCallsFrom(message.content)) {
          const argsText = toolArgsText(call.args);
          calls.set(
            call.callId,
            this.push({
              id: this.nextItemId++,
              kind: 'tool',
              turn: this.currentTurn,
              step: this.currentStep,
              callId: call.callId,
              name: call.name,
              title: toolTitle(call.name),
              family: toolFamily(call.name),
              summary: toolSummary(call.name, call.args),
              ...(argsText === undefined ? {} : { argsText }),
              // 结果还没配上：先标成「进行中」，配对成功或被判定为缺口时才改。
              state: 'running',
              access: 'read',
              startedAt: at,
              endedAt: 0,
              durationMs: 0
            }) as ToolItemView
          );
          this.noteToolCall();
        }
        const blocks = blocksFromMessage(message);
        const usage = usageView(message);
        this.accumulateUsage(message);
        if (hasRenderableBlock(blocks))
          this.push({
            id: this.nextItemId++,
            kind: 'assistant',
            content: blocks,
            turn: this.currentTurn,
            step: this.currentStep,
            // 历史没有逐 chunk 时间戳，三步时间都取这条消息的时间：TTFT 在历史轮次里无意义，
            // 但「这一步何时结束」是可用的。
            timing: { stepStartTime: at, firstTokenTime: at, completedTime: at },
            ...(usage === undefined ? {} : { usage })
          });
        this.noteAssistantStep();
        if (message.stopReason === 'error') {
          this.turnStatus = 'error';
          this.noteHostFailure(message, at);
        } else if (message.stopReason === 'aborted') this.turnStatus = 'aborted';
        continue;
      }
      if (message.role === 'toolResult') {
        const at2 = typeof message.timestamp === 'number' ? message.timestamp : at;
        const outcome = toolOutcome(
          {
            content: message.content,
            ...(message.details === undefined ? {} : { details: message.details })
          },
          message.isError === true
        );
        const item = calls.get(message.toolCallId);
        if (item !== undefined) {
          item.state = outcome.state;
          item.result = this.sanitizeResult(outcome.result);
          item.endedAt = at2;
          item.durationMs = Math.max(0, at2 - item.startedAt);
          item.version += 1;
          calls.delete(message.toolCallId);
        } else {
          // 调用头被压缩裁剪掉了，结果还在。不能把结果丢掉：单独立一条工具条目，
          // 摘要留空（浏览器会显示调用 ID），这是可用信息与"假装完整"之间的取舍。
          this.push({
            id: this.nextItemId++,
            kind: 'tool',
            turn: this.currentTurn,
            step: this.currentStep || 1,
            callId: message.toolCallId,
            name: message.toolName,
            title: toolTitle(message.toolName),
            family: toolFamily(message.toolName),
            summary: '',
            state: outcome.state,
            access: 'read',
            startedAt: at2,
            endedAt: at2,
            durationMs: 0,
            result: this.sanitizeResult(outcome.result)
          });
        }
        continue;
      }
      // 其余 role（例如 Pi 的 `bashExecution`）在浏览器侧没有对应视图，明确忽略而不是猜形态。
    }
    // 一直没有配上结果的调用（中断、或结果落在窗口之外）：标成「结果待核实」，
    // 而不是让历史里的工具行永远停在「进行中」。
    for (const item of calls.values()) {
      item.state = 'unknown';
      item.version += 1;
    }
    // 最后一轮的结束时间：取已知的最后一条消息时间（见 `lastTimestamp` 的说明）。
    // 会话仍在运行时保持「进行中」，否则按已收敛的状态封口。
    close(lastTimestamp || Date.now(), this.busy ? 'open' : this.turnStatus);
  }

  private handleEvent = (event: AgentSessionEvent): void => {
    // 只记非流式事件的类型。`message_update` 每个 delta 触发一次，而 `event.message` 是
    // **全量** partial 快照，逐条 `JSON.stringify` 会在一次长回答里写出 MB 级日志（实测
    // 单轮 0.7～9.8MB）——那是在 event loop 上按 delta 执行的 O(n²) 开销。诊断见
    // `artifacts/web-streaming-diagnosis-and-plan.md`。
    if (event.type !== AgentSessionEventType.MessageUpdate) console.log('event', event.type);

    switch (event.type) {
      case AgentSessionEventType.AgentStart:
        this.busy = true;
        this.cancelling = false;
        this.startedAt = Date.now();
        this.status = '正在处理';
        // 一次提交 = 一个用户回合；浏览器按这个回合切分轮次，不再按 user 条目猜。
        this.openTurn();
        break;
      case AgentSessionEventType.TurnStart:
        // 一次模型响应开始：步序号递增，并记下本步起点（首 token 延迟的基准）。
        this.currentStep += 1;
        this.stepStartedAt = Date.now();
        this.firstTokenTime = 0;
        break;
      case AgentSessionEventType.MessageStart: {
        const message = event.message;
        if (message.role === 'user') {
          // 提交时已经回显过本轮输入；扩展命令不会产生 user 消息，所以这里才需要去重。
          if (this.echoPending) {
            this.echoPending = false;
            break;
          }
          const text = messageText(message);
          if (text.trim()) this.push({ id: this.nextItemId++, kind: 'user', text });
        } else if (message.role === 'assistant' && this.currentStep === 0) {
          // `turn_start` 缺失时的兜底：步序号至少为 1，否则条目会落到「第 0 步」。
          this.currentStep = 1;
          this.stepStartedAt = Date.now();
        }
        break;
      }
      case AgentSessionEventType.MessageUpdate: {
        const update = event.assistantMessageEvent;
        // 内容块：不判别 `update.type`（快照是唯一入口），只把 `partial.content` 重新投影。
        // `text` 也不再靠 delta 累加——快照里的文本是全量，累加只会多出一个真相。
        // `partial` 缺失或 `content` 不是数组时什么都不做：真实 Pi 事件一定有 partial，
        // 这道判断只兜住手写样例与将来的形状漂移，**不做 delta 回退**。（联合里的
        // `done` 成员没有 partial，所以按可选字段取。）
        const partial = (update as { partial?: { content?: unknown } }).partial;
        if (partial !== undefined && Array.isArray(partial.content)) {
          this.liveBlocks = blocksFromContent(partial.content, this.liveBlocks);
        }
        // 思考不在块序列里（过程区的一条独立行），仍按增量累加；同时记下首 token 与这段思考
        // 的起点——前者算 TTFT，后者算思考条目的起止时间。
        if (this.firstTokenTime === 0) this.firstTokenTime = Date.now();
        if (update.type === 'thinking_delta') {
          if (this.thinkingStartedAt === 0) this.thinkingStartedAt = Date.now();
          this.liveThinking += update.delta;
        }
        break;
      }
      case AgentSessionEventType.MessageEnd: {
        const message = event.message;
        if (message.role === 'assistant') {
          const blocks = blocksFromMessage(message);
          const completedTime = Date.now();
          // 思考先落条目：这一帧之后 `liveThinking` 就被清空，不落条目它便只存在于流式期。
          this.flushReasoning(completedTime);
          const timing: AssistantTimingView = {
            stepStartTime: this.stepStartedAt || completedTime,
            firstTokenTime: this.firstTokenTime || completedTime,
            completedTime
          };
          const usage = usageView(message);
          this.accumulateUsage(message);
          if (hasRenderableBlock(blocks))
            this.push({
              id: this.nextItemId++,
              kind: 'assistant',
              content: blocks,
              turn: this.currentTurn,
              step: this.currentStep || 1,
              timing,
              ...(usage === undefined ? {} : { usage })
            });
          this.noteAssistantStep();
          this.liveBlocks = [];
          this.liveThinking = '';
          if (message.stopReason === 'error') {
            this.turnStatus = 'error';
            this.noteHostFailure(message, completedTime);
          } else if (message.stopReason === 'aborted') {
            this.turnStatus = 'aborted';
            this.push({
              id: this.nextItemId++,
              kind: 'notice',
              text: '本轮已停止。'
            });
          }
        }
        break;
      }
      case AgentSessionEventType.ToolExecutionStart: {
        const argsText = toolArgsText(event.args);
        const item = this.push({
          id: this.nextItemId++,
          kind: 'tool',
          turn: this.currentTurn,
          step: this.currentStep || 1,
          callId: event.toolCallId,
          name: event.toolName,
          title: toolTitle(event.toolName),
          family: toolFamily(event.toolName),
          summary: toolSummary(event.toolName, event.args),
          ...(argsText === undefined ? {} : { argsText }),
          state: 'running',
          access: 'read',
          startedAt: Date.now(),
          endedAt: 0,
          durationMs: 0
        }) as ToolItemView;
        this.activities.set(event.toolCallId, item);
        this.noteToolCall();
        break;
      }
      case AgentSessionEventType.ToolExecutionEnd: {
        const item = this.activities.get(event.toolCallId);
        if (item !== undefined) {
          const outcome = toolOutcome(event.result, event.isError);
          item.state = outcome.state;
          item.result = this.sanitizeResult(outcome.result);
          item.endedAt = Date.now();
          item.durationMs = Math.max(0, item.endedAt - item.startedAt);
          this.status = '正在处理';
          item.version += 1;
        }
        this.activities.delete(event.toolCallId);
        break;
      }
      case AgentSessionEventType.AgentEnd:
        this.busy = false;
        this.status = '';
        this.closeTurn(this.turnStatus);
        // 本轮的 token 用量此时已经写入会话条目，重算一次让顶栏跟着增长。
        this.recomputeTokenUsage();
        break;
      case AgentSessionEventType.AgentSettled:
        this.busy = false;
        this.cancelling = false;
        this.startedAt = 0;
        this.status = '';
        this.closeTurn(this.turnStatus);
        this.settle();
        this.scheduleTitleRefresh();
        this.requestSuggestions();
        break;
      case AgentSessionEventType.CompactionStart:
        this.hostProcess(
          event.reason === 'manual' ? '正在压缩会话上下文…' : '上下文接近上限，正在自动压缩…'
        );
        break;
      case AgentSessionEventType.CompactionEnd:
        if (event.errorMessage) this.hostProcess('会话上下文整理未完成，宿主保留已有内容。');
        else if (event.aborted) this.hostProcess('会话上下文整理已停止。');
        else this.hostProcess('会话上下文已整理。');
        break;
      case AgentSessionEventType.AutoRetryStart:
        this.hostProcess(`请求未完成，正在内部重试（${event.attempt}/${event.maxAttempts}）。`);
        break;
      case AgentSessionEventType.AutoRetryEnd:
        this.hostProcess(event.success ? '内部重试已完成。' : '内部重试仍未完成。');
        break;
      default:
        break;
    }
    this.emit();
  };

  /** 宿主侧的运行提示：压缩、重试这类与模型无关的过程也进过程区，而不是只写日志。 */
  private hostProcess(text: string, at = Date.now()): void {
    this.push({
      id: this.nextItemId++,
      kind: 'reasoning',
      source: 'host',
      label: '宿主校验过程',
      turn: this.currentTurn,
      step: this.currentStep || 1,
      text: `【宿主校验过程】${text}`,
      state: 'done',
      startedAt: at,
      endedAt: at
    });
  }

  /** 模型响应失败：有结构化诊断就落一条诊断，没有就落一条通用说明。 */
  private noteHostFailure(message: AssistantMessage, at: number): void {
    const diagnostic = assistantErrorDiagnostic(message);
    if (diagnostic) this.noteHostDiagnostic(diagnostic, at);
    else this.hostProcess('当前响应未完成；已完成部分保留。', at);
  }

  /** 同一条诊断只落一次：`message_end` 与重建可能都会遇到它。 */
  private noteHostDiagnostic(diagnostic: ErrorDiagnostic, at = Date.now()): void {
    if (this.hostDiagnosticIds.has(diagnostic.errorId)) return;
    this.hostDiagnosticIds.add(diagnostic.errorId);
    this.hostProcess(
      `${diagnostic.code}：当前响应未完成；已完成部分保留。${diagnostic.issues.map(issue => `${issue.path}：${issue.message}`).join('；')}`,
      at
    );
  }

  /** 唤醒整轮评估的等待者；多个出口共用，重复调用无害。 */
  private settle(): void {
    const waiter = this.turnWaiter;
    this.turnWaiter = undefined;
    waiter?.();
  }

  /** 仅执行预设的只读查询 */
  async regressionSample(kind: string): Promise<unknown> {
    if (!Object.hasOwn(REGRESSION_INPUTS, kind)) throw new AppError('INVALID_INPUT', '未知组件');
    const key = kind as keyof typeof REGRESSION_INPUTS;
    const tool = this.evalTools.find(item => item.name === RESULT_SPECS[key].tool);
    if (!tool) throw new AppError('INVALID_INPUT', '未注册查询工具');
    const args = z.object(tool.input).parse(REGRESSION_INPUTS[key]);
    const client = new BangumiClient({ timeoutMs: 30000, proxyManager: new AutoProxyManager() });
    try {
      const value = await tool.execute(client, args, AbortSignal.timeout(30000));
      if ((value as { kind?: unknown }).kind !== key) throw new Error('工具返回种类与场景不一致');
      return value;
    } finally {
      await client.close().catch(() => undefined);
    }
  }

  /** 执行工具或对话评估 */
  async runEvalCase(caseId: string): Promise<EvalRunView> {
    const def = EVAL_CASES.find(item => item.id === caseId);
    if (def === undefined) throw new AppError('INVALID_INPUT', `没有用例 ${caseId}。`);
    const view = toView(def);
    if (def.mode === 'tool')
      return await runToolCase(view, {
        tools: this.evalTools,
        timeoutMs: EVAL_TIMEOUT_MS,
        allowLive: true
      });
    this.evalProgress = { caseId, running: true, turns: [] };
    try {
      return await runTurnCase(view, { runTurn: input => this.runEvalTurn(input) });
    } finally {
      this.evalProgress = { ...this.evalProgress, running: false };
    }
  }

  /** 读当前评估进度；弹窗据此逐轮更新。 */
  evalProgressView(): EvalProgressView {
    return { ...this.evalProgress, turns: [...this.evalProgress.turns] };
  }

  /**
   * 提交一句话并等本轮静默，返回该轮的终态、轨迹与指标。
   *
   * 等的是 `agent_settled` 而不是 `agent_end`：自动重试与压缩也属于这一轮，
   * 提前收尾会把它们的耗时算到下一轮。
   */
  async runEvalTurn(input: string): Promise<TurnOutcome> {
    if (this.busy) throw new AppError('WEB_BUSY', '会话正在运行，无法执行整轮用例。');
    const turnNumber = this.currentTurn + 1;
    const settled = new Promise<void>(resolve => {
      this.turnWaiter = resolve;
    });
    await this.submit(input, false);
    await Promise.race([
      settled,
      new Promise<never>((_, reject) => {
        const timer = setTimeout(
          () => reject(new AppError('EVAL_TIMEOUT', '整轮用例超时未结束。')),
          EVAL_TURN_TIMEOUT_MS
        );
        timer.unref();
        void settled.finally(() => clearTimeout(timer));
      })
    ]);
    const turn = this.turnItems.get(turnNumber);
    if (turn === undefined) throw new AppError('EVAL_NO_TURN', '本轮没有产生轮次条目。');
    const items = this.items.filter(
      (item): item is ToolItemView => item.kind === 'tool' && item.turn === turnNumber
    );
    const status =
      turn.status === 'aborted' ? 'aborted' : turn.status === 'error' ? 'error' : 'done';
    const steps = stepsOf(this.items, turnNumber, input);
    const answers = this.items.filter(
      (item): item is Extract<TranscriptItemView, { kind: 'assistant' }> =>
        item.kind === 'assistant' && item.turn === turnNumber
    );
    const text = answers.map(item => item.content.map(block => block.text).join('')).join('\n');
    // 进度里补一块：弹窗轮询到它就把这一轮的步骤与指标画出来。
    if (this.evalProgress.running) {
      this.evalProgress.turns.push({
        index: this.evalProgress.turns.length + 1,
        input,
        status,
        metrics: turn.metrics ?? null,
        steps
      });
    }
    return {
      status,
      calls: items.map(item => item.name),
      steps,
      text,
      ...(turn.metrics === undefined ? {} : { metrics: turn.metrics })
    };
  }

  async submit(input: string, suggest = true): Promise<void> {
    const text = input.trim();
    if (!text) throw new AppError('INVALID_INPUT', '输入不能为空。');
    this.suggestEnabled = suggest;
    const session = this.runtime.session;
    // 先回显本轮输入：扩展命令（例如 /session-name）不产生 user 消息，
    // 若不回显，浏览器会一直停在首屏，命令结果也无处显示。
    this.echoPending = true;
    this.echoGeneration += 1;
    const generation = this.echoGeneration;
    this.push({ id: this.nextItemId++, kind: 'user', text });
    this.emit();
    const options = session.isStreaming ? { streamingBehavior: 'followUp' as const } : {};
    void session
      .prompt(text, options)
      .catch(error => {
        this.hostProcess(exceptionErrorView(error).text);
        this.closeTurn('error');
        this.settle();
        this.emit();
      })
      // 只有本代仍是当前代才复位：连着提交多轮时，上一轮的收尾不能清掉下一轮的标记。
      .finally(() => {
        if (this.echoGeneration === generation) this.echoPending = false;
      });
  }

  async cancel(): Promise<void> {
    if (!this.runtime.session.isStreaming) return;
    this.cancelling = true;
    this.emit();
    try {
      await this.runtime.session.abort();
    } finally {
      this.cancelling = false;
      this.emit();
    }
  }

  /**
   * 切换当前模型，并写成本机 Pi 的默认模型。
   *
   * `settings.json` 里的 `defaultProvider`/`defaultModel` 让重启后沿用这次选择；恢复
   * 旧会话时仍以会话内的模型变更条目为准，这里不改变那条语义。
   */
  async setModel(provider: string, model: string): Promise<void> {
    const found = this.runtime.session.modelRuntime
      .getAvailableSnapshot()
      .find(candidate => candidate.provider === provider && candidate.id === model);
    if (!found) throw new AppError('MODEL_NOT_FOUND', '该模型不在当前可用列表中。');
    await this.runtime.session.setModel(found);
    this.runtime.services.settingsManager.setDefaultModelAndProvider(provider, model);
    this.emit();
  }

  /**
   * 切换思考强度，并把它写成本机 Pi 的默认值。
   *
   * 级别必须来自当前模型的可用列表：`persist` 写进 `settings.json` 的是请求值，而
   * 不是 Pi 收敛后的生效值，先在这里挡住，免得把当前模型不支持的级别写成默认。
   * 写入的是隔离 Pi 目录（`<agentDir>/settings.json`）里的 `defaultThinkingLevel`：
   * 重启后新会话直接生效，恢复旧会话时以该会话内的级别变更条目为准。切换只影响
   * 之后的请求，已经发出的那一轮参数不变。
   */
  setThinkingLevel(level: ThinkingLevel): void {
    const session = this.runtime.session;
    const available = session.getAvailableThinkingLevels();
    const describe = (candidate: ThinkingLevel): string =>
      `${THINKING_LABELS[candidate]}（${candidate}）`;
    if (!available.includes(level))
      throw new AppError(
        'INVALID_INPUT',
        available.length === 0
          ? '尚未选择模型，无法设置思考强度。'
          : `思考强度只能是 ${available.map(describe).join('、')}。`
      );
    const previous = session.thinkingLevel;
    session.setThinkingLevel(level, { persist: true });
    const applied = session.thinkingLevel;
    this.pushNotice(
      previous === applied
        ? `思考强度已是 ${describe(applied)}，已保存为本机默认；重启后保留。`
        : `思考强度已切换为 ${describe(applied)}，并已保存为本机默认；重启后保留。`
    );
    this.emit();
  }

  /** 本会话当前模型；进程级视图据此标记 current。 */
  currentModel(): Model<Api> | undefined {
    return this.runtime.session.model;
  }

  /** 切到指定模型；宿主启动时没有可用模型时由 manager 调用。 */
  async applyModel(model: Model<Api>): Promise<void> {
    await this.runtime.session.setModel(model);
    this.emit();
  }

  /** 历史会话列表；每次都要扫会话目录，只给侧栏与切换兜底用。 */
  async sessionsView(): Promise<SessionsView> {
    const session = this.runtime.session;
    const infos = await SessionManager.list(this.cwd, this.sessionDir).catch(() => []);
    const sessionFile = session.sessionFile;
    const sessions: SessionOptionView[] = infos.map(info => ({
      id: info.id,
      path: info.path,
      name: sessionDisplayName(info.name, info.firstMessage),
      modified: info.modified.toISOString(),
      messageCount: info.messageCount,
      current: sessionFile !== undefined && info.path === sessionFile
    }));
    // 首条消息尚未落盘时也展示当前会话；命名事件随后驱动浏览器刷新列表。
    if (sessionFile && !sessions.some(info => info.current)) {
      sessions.unshift({
        id: session.sessionId,
        path: sessionFile,
        name: sessionDisplayName(session.sessionName, ''),
        modified: new Date().toISOString(),
        messageCount: 0,
        current: true
      });
    }
    return { sessions };
  }

  /** 斜杠命令候选：扩展命令 + 技能。 */
  async commandsView(): Promise<CommandsView> {
    const session = this.runtime.session;
    const commands: CommandOptionView[] = session.extensionRunner
      .getRegisteredCommands()
      .map(command => ({
        name: command.invocationName,
        description: command.description ?? '',
        source: 'extension'
      }));
    for (const skill of this.runtime.services.resourceLoader.getSkills().skills) {
      commands.push({
        name: `skill:${skill.name}`,
        description: skill.description,
        source: 'skill'
      });
    }
    return { commands };
  }

  async dispose(): Promise<void> {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    this.suggestController?.abort();
    this.suggestController = undefined;
    for (const timer of this.titleRefreshTimers) clearTimeout(timer);
    this.titleRefreshTimers.clear();
    // 摘掉换会话钩子，避免运行结束后仍指向已释放的会话。
    this.runtime.setRebindSession(undefined);
    this.activities.clear();
    this.busy = false;
    this.cancelling = false;
    this.listeners.clear();
  }
}
