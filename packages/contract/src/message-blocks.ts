import type { MessageBlock } from "./protocol.js";

/**
 * 消息内容块的投影：把上游下发的 `content` 快照映射成协议里的 `MessageBlock[]`。
 *
 * 为什么单独成模块：宿主 `session.ts` 的 `handleEvent` / `rebuild` 必须做**同一件事**，
 * 两边一旦各写一份就会漂移。本模块是纯函数 + 纯数据，只 `import type`，
 * 因此宿主（NodeNext 解析 `./protocol.js`）与浏览器（Vite 打包）可以共用同一份源码。
 *
 * 三条设计原则：
 *
 * 1. **只留文本块。** 11 种展示卡片已经退场，工具结果改由前端按 `toolName + data.kind`
 *    渲染视图；上游 `content` 里的卡片块在这里直接丢弃，历史会话因此不会白屏。
 * 2. **块的"出现 / 成长 / 完成"全部由快照表达。** 调用方不需要判别
 *    `assistantMessageEvent.type`（那是上游的事），只要有快照就能投影。
 * 3. **结构共享只对文本生效**：文本没变时复用上一帧的块对象，避免每个 delta 都重渲染。
 */

/** 已经告警过的未知 type：一轮投影里同一种只报一次，避免刷屏。 */
const warnedTypes = new Set<string>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 投影单个块；不是文本块时返回 undefined（静默丢弃）。
 *
 * `previous` 是**上一帧投影结果的同下标块**，用于结构共享：`partial` 每帧都重新解析，
 * 文本没变时复用对象引用，下游的 `memo` 才有意义。
 */
function blockFrom(raw: unknown, previous: MessageBlock | undefined): MessageBlock | undefined {
  if (!isRecord(raw)) return undefined;
  if (raw["type"] !== "text") return undefined;
  const text = raw["text"];
  if (typeof text !== "string") return undefined;
  if (previous !== undefined && previous.text === text) return previous;
  return { type: "text", text };
}

/**
 * 从 `content` 快照投影出块数组；不是数组时返回空数组。
 *
 * 被忽略的块（卡片块、形状不对的项）不占输出下标，因此 `previous` 按**输出下标**比对——
 * 前提是前后两帧的忽略模式一致；不一致时最多退化成重建对象（多渲染一次），不会错误复用。
 */
export function blocksFromContent(
  content: unknown,
  previous?: readonly MessageBlock[],
): MessageBlock[] {
  if (!Array.isArray(content)) return [];
  const blocks: MessageBlock[] = [];
  for (const raw of content) {
    const block = blockFrom(raw, previous?.[blocks.length]);
    if (block !== undefined) blocks.push(block);
  }
  return blocks;
}

/**
 * 终态投影：`message_end` 的 assistant 消息。
 *
 * 不做结构共享——流式已经结束，这一次性构造的对象接下来就是历史条目的一部分。
 */
export function blocksFromMessage(message: unknown): MessageBlock[] {
  if (!isRecord(message)) return [];
  return blocksFromContent(message["content"]);
}

/**
 * 思考块：`{ type: 'thinking', thinking, thinkingSignature?, redacted? }`。
 *
 * 一条 assistant 消息里可能有多个思考块（会被工具调用或正文打断），这里合并成一段文本——
 * 过程区的一条思考行本来就是一段可折叠文本，不需要保留块边界。`redacted` 的块没有可见
 * 文本（加密载荷在 `thinkingSignature` 里），直接跳过，而不是显示一串密文。
 */
export function reasoningTextFrom(content: unknown): string {
  if (!Array.isArray(content)) return "";
  const parts: string[] = [];
  for (const raw of content) {
    if (!isRecord(raw) || raw["type"] !== "thinking") continue;
    if (raw["redacted"] === true) continue;
    const thinking = raw["thinking"];
    if (typeof thinking === "string" && thinking.trim().length > 0) parts.push(thinking);
  }
  return parts.join("\n\n");
}

/** 工具调用头：`{ type: 'toolCall', id, name, arguments }`。 */
export interface ToolCallHead {
  callId: string;
  name: string;
  /** 模型给出的原始参数；形状由各工具自己定义，宿主只透传。 */
  args: unknown;
}

/**
 * 从一条 assistant 消息里取出工具调用头。
 *
 * 它只回答「调用了什么、参数是什么」；状态与结果来自 `tool_execution_start/update/end`
 * 事件（以及历史重建时的 `toolResult` 消息），因此这里刻意不带状态——同一个事实不留两个来源。
 */
export function toolCallsFrom(content: unknown): ToolCallHead[] {
  if (!Array.isArray(content)) return [];
  const calls: ToolCallHead[] = [];
  for (const raw of content) {
    if (!isRecord(raw) || raw["type"] !== "toolCall") continue;
    const callId = raw["id"];
    const name = raw["name"];
    if (typeof callId !== "string" || callId.length === 0) continue;
    if (typeof name !== "string" || name.length === 0) continue;
    calls.push({ callId, name, args: raw["arguments"] });
  }
  return calls;
}

/**
 * 这一批块里有没有值得落条目的内容。
 *
 * 纯空白文本块不算（避免空气泡）。
 */
export function hasRenderableBlock(blocks: readonly MessageBlock[]): boolean {
  return blocks.some((block) => block.text.trim().length > 0);
}

/** 开发期告警：把一个未知块 type 报一次（供接收侧调用，宿主投影不报）。 */
export function warnUnknownBlockType(type: string): void {
  if (warnedTypes.has(type)) return;
  warnedTypes.add(type);
  console.warn(`[content] 未登记的内容块 type「${type}」，该块已丢弃。`);
}
