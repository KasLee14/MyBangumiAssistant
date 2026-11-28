/**
 * 展示状态
 *
 * 职责：维护一个真实用户回合的正文缓存、装配器、组件目录与本轮终态。
 * 边界：只处理展示契约（何时开启、何时收尾、参数审计落到哪里）；
 * 工具注册、读取轮次与 MCP 连接各自独立，不在这里创建。
 */
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import type { AssistantMessage } from '@earendil-works/pi-ai';
import { toolArgumentSource } from '../../pi/index.js';
import {
  createComponentCatalogState,
  type ComponentCatalogState,
} from '../../output/presentation/component-catalog.js';
import {
  PresentationStore,
} from '../../output/presentation/presentation-store.js';
import {
  ReplyAssembler,
  PRESENTATION_ENTRY_TYPE,
  isPresentationSource,
} from '../../output/presentation/reply-assembler.js';
import type { PresentationArgumentAudit } from '../../output/presentation/presentation-arguments.js';
import { preparePresentationArguments } from '../../output/presentation/presentation-arguments.js';
import type { ResourceContentResolver } from '../../output/content/resource-content.js';
import type { TraceRecorder } from '../../tracing/recorder.js';

/** 本轮展示的终态；只有 agent_settled 才会把它写成正文状态。 */
export type PresentationStatus = 'completed' | 'error' | 'aborted';

/** 助手消息里能确定终态的停因；其余停因保持上一次判定。 */
const ERROR_STOP_REASONS = ['error', 'length', 'deferred'];

/** 展示工具原始参数的审计上下文，与 createPresentationTools 相同。 */
type ArgumentContext = Parameters<typeof preparePresentationArguments>[3];

export interface PresentationState {
  /** 本轮准备过的组件缓存 */
  readonly store: PresentationStore;
  /** 正文装配器：稳定回答 ID、完成前缀与失败计数 */
  readonly assembler: ReplyAssembler;
  /** 组件目录：已加载 Schema 与本轮引用校验 */
  readonly catalog: ComponentCatalogState;
  /** 真实用户轮开始：开新缓存、开新回答并重置本轮标记。 */
  beginTurn(requestId: string): void;
  /** 本轮是否已经看到携带来源标记的助手消息；工具事件据此判断是否属于展示阶段。 */
  sourceSeen(): boolean;
  /** 观察一条助手消息：只有携带当前请求来源标记的正文才计入终态。 */
  observeAssistant(message: AssistantMessage, requestId: string | undefined): void;
  /** 会话静置：按本轮终态收尾正文；没有正文或恢复耗尽记为错误。 */
  settle(): void;
  /** 记录展示工具参数审计；repair/rejected 另存脱敏原文以便本地诊断。 */
  recordArguments(audit: PresentationArgumentAudit, context?: ArgumentContext): void;
}

export interface PresentationStateOptions {
  pi: ExtensionAPI;
  trace: TraceRecorder;
  /** 缓存资源解析器；展示缓存与读取轮次共用同一份引用校验 */
  resolver: ResourceContentResolver;
}

export function createPresentationState(
  options: PresentationStateOptions,
): PresentationState {
  const { pi, trace, resolver } = options;
  const store = new PresentationStore(resolver);
  const assembler = new ReplyAssembler((snapshot) => {
    pi.appendEntry(PRESENTATION_ENTRY_TYPE, snapshot);
    trace.record('presentation.snapshot', snapshot);
  });
  const catalog = createComponentCatalogState();
  let status: PresentationStatus = 'completed';
  let sourceSeen = false;

  return {
    store,
    assembler,
    catalog,
    beginTurn(requestId) {
      store.begin();
      assembler.begin(requestId);
      status = 'completed';
      sourceSeen = false;
    },
    sourceSeen: () => sourceSeen,
    observeAssistant(message, requestId) {
      if (message.role !== 'assistant' || !isPresentationSource(message)) return;
      const owner = message.diagnostics?.findLast(
        (value) => value.type === 'bangumi_presentation_source',
      )?.details?.turnId;
      if (owner !== requestId) return;
      sourceSeen = true;
      if (ERROR_STOP_REASONS.includes(message.stopReason)) status = 'error';
      else if (message.stopReason === 'aborted') status = 'aborted';
      else if (message.stopReason === 'stop') status = 'completed';
    },
    settle() {
      const snapshot = assembler.snapshot();
      assembler.finish(
        status === 'aborted'
          ? 'aborted'
          : assembler.recoveryExhausted || !snapshot?.content.length
            ? 'error'
            : status,
      );
    },
    recordArguments(audit, context) {
      const value = {
        ...audit,
        ...(context?.toolCall?.id ? { toolCallId: context.toolCall.id } : {}),
      };
      pi.appendEntry('bangumi/presentation_arguments', value);
      trace.record('presentation.arguments', value);
      if (audit.status === 'repaired' || audit.status === 'rejected') {
        const source = context && toolArgumentSource(context.toolCall);
        if (source) trace.presentationArgumentsDebug(value, source.raw);
      }
    },
  };
}
