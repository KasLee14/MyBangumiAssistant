/**
 * 工具视图：把一次只读工具调用投影成浏览器要显示的结构
 *
 * 职责：工具名到呈现规格的查询，以及工具结果到文本视图的投影。
 * 边界：呈现规格不在这里定义，装配期由工具目录注入；本文件只管投影与裁剪。
 */
import type { AgentToolResult } from '@earendil-works/pi-agent-core';

import type { MessageBlock, ToolResultView } from '@bgm/contract';

import type { ToolCatalog, ToolFamily, ToolPresentation } from '../contract/tool.js';

/** 参数摘要上限：一个流水行的宽度决定它不该更长（对齐 DSH 的 160 grapheme 量级）。 */
const SUMMARY_LIMIT = 160;
/** 参数原文上限：超过就不下发，展开体只显示摘要。 */
const ARGS_LIMIT = 4096;
/** 结果文本上限：按字符与行数双重裁剪，超出由 `truncated` 告知浏览器。 */
const TEXT_LIMIT = 8192;
const TEXT_LINE_LIMIT = 200;

const FALLBACK: ToolPresentation = { title: '工具调用', family: 'tools', summaryKeys: [] };

/**
 * 工具名 → 呈现规格。
 *
 * 唯一来源是工具面的目录：装配期注入一次，之后只读。未知工具回落为通用「工具调用」，
 * 保证目录与注册表短暂不一致时过程区仍可渲染。
 */
let lookup: (name: string) => ToolPresentation = () => FALLBACK;

/** 装配期注入：用工具目录建立名字到呈现规格的映射。 */
export function installToolCatalog(catalog: ToolCatalog): void {
  const byName = new Map<string, ToolPresentation>();
  for (const group of catalog)
    for (const tool of group.tools) byName.set(tool.name, tool.presentation);
  lookup = name => byName.get(name) ?? FALLBACK;
}

/** 找一个工具对应的呈现规格。 */
export function toolSpec(name: string): ToolPresentation {
  return lookup(name);
}

/** 中文标题；未知工具回落为「工具调用」。 */
export function toolTitle(name: string): string {
  return toolSpec(name).title;
}

/** 过程组标题里的活动分类。 */
export function toolFamily(name: string): ToolFamily {
  return toolSpec(name).family;
}

/**
 * Pi 的工具结果信封。
 *
 * 6 个只读工具把 JSON 载荷同时放在 `details` 与 `structuredContent` 上，`content` 只是
 * 同一份载荷的模型侧文本；投影只读这三处，不猜别的形状。
 */
type ToolEnvelope = Partial<
  Pick<AgentToolResult<unknown>, 'content' | 'details' | 'structuredContent' | 'isError'>
>;

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** 判断是否为普通对象 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** 事件里的结果 → 信封形状；不是对象时当作空信封。 */
function envelopeOf(result: unknown): ToolEnvelope {
  return record(result);
}

/** 取 `a.b.c` 形式的嵌套字段；任一段缺失即返回 undefined。 */
function pick(source: Record<string, unknown>, path: string): unknown {
  let current: unknown = source;
  for (const segment of path.split('.')) {
    const holder = record(current);
    if (!(segment in holder)) return undefined;
    current = holder[segment];
  }
  return current;
}

/** 压平空白并截断；摘要与错误文案都走这里，避免控制字符与换行破坏单行布局。 */
function clamp(value: string, limit = SUMMARY_LIMIT): string {
  const flat = value
    // eslint-disable-next-line no-control-regex -- 清洗控制字符，避免破坏单行布局
    .replace(/[\u0000-\u001f\u007f-\u009f]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
  return flat.length > limit ? `${flat.slice(0, limit)}…` : flat;
}

/**
 * 参数摘要。
 *
 * 优先按规格里的字段顺序取第一个可用值，其次取参数对象里第一个非空字符串——这是
 * 保守的退化路径：宁可显示一个不完美的参数，也不要让流水行只剩工具名。
 */
export function toolSummary(name: string, args: unknown): string {
  const data = record(args);
  for (const key of toolSpec(name).summaryKeys) {
    const value = pick(data, key);
    if (typeof value === 'string' && value.trim()) return clamp(value);
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    if (typeof value === 'boolean') return String(value);
  }
  for (const value of Object.values(data)) {
    if (typeof value === 'string' && value.trim()) return clamp(value);
  }
  return '';
}

/** 参数原文（展开体用）；超过阈值或无法序列化时返回 undefined，由摘要兜住。 */
export function toolArgsText(args: unknown): string | undefined {
  if (args === undefined || args === null) return undefined;
  let text: string;
  try {
    text = JSON.stringify(args, null, 2);
  } catch {
    return undefined;
  }
  if (typeof text !== 'string' || !text.trim()) return undefined;
  return text.length > ARGS_LIMIT ? undefined : text;
}

/** 空容器：`{}` 与 `[]` 都不算内容，不能拿去当正文 */
function isEmptyPayload(value: unknown): boolean {
  if (Array.isArray(value)) return value.length === 0;
  return isRecord(value) && Object.keys(value).length === 0;
}

/** 模型侧文本：信封 `content` 里的全部 text 段 */
function contentTextOf(envelope: ToolEnvelope): string {
  if (!Array.isArray(envelope.content)) return '';
  const parts: string[] = [];
  for (const part of envelope.content) {
    const value = record(part).text;
    if (typeof value === 'string' && value.trim() !== '') parts.push(value);
  }
  return parts.join('\n');
}

/**
 * 结果正文：工具载荷原样序列化，压缩成一段可读文本。
 *
 * 6 个只读工具返回的是 JSON 记录（作品、章节、评论、收藏），浏览器把它渲染成等宽
 * 引用块。载荷缺失或为空容器时退回 Pi 包装层给出的文本；两者都没有就留空。
 */
function resultText(envelope: ToolEnvelope): { text: string; truncated: boolean } {
  const details = envelope.details ?? envelope.structuredContent;
  const strings: string[] = [];
  if (details !== undefined && !isEmptyPayload(details)) {
    try {
      strings.push(JSON.stringify(details, null, 2));
    } catch {
      // 无法序列化的载荷（循环引用等）没有可显示的文本，交给 errorText 兜住。
    }
  }
  if (strings.length === 0) {
    const content = contentTextOf(envelope);
    if (content !== '') strings.push(content);
  }

  // eslint-disable-next-line no-control-regex -- 清洗控制字符，避免破坏正文
  let text = strings.join('\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu, '');
  let truncated = false;
  const lines = text.split('\n');
  if (lines.length > TEXT_LINE_LIMIT) {
    text = lines.slice(0, TEXT_LINE_LIMIT).join('\n');
    truncated = true;
  }
  if (text.length > TEXT_LIMIT) {
    text = text.slice(0, TEXT_LIMIT);
    truncated = true;
  }
  return { text, truncated };
}

/**
 * 失败文案：优先取 Bangumi 错误信封的 code 与 message；信封为空（例如 Pi 的参数
 * 校验失败，`details` 是 `{}`）时取模型侧文本的首行——那才是真实原因，不能显示 `{}`。
 */
function failedText(details: unknown, text: string, content: string): string {
  const error = record(record(details).error);
  const message = error.message;
  if (typeof message === 'string' && message.trim()) {
    const code = error.code;
    return clamp(typeof code === 'string' && code !== '' ? `${code}：${message}` : message, 400);
  }
  const source = content.trim() !== '' ? content : text;
  const first =
    source
      .split('\n')
      .map(line => line.trim())
      .find(line => line !== '') ?? '';
  return clamp(first, 200) || '工具执行失败。';
}

/** 一次工具调用的结果投影。 */
export interface ToolOutcome {
  /** 只读工具只有两种终态：成功，或失败（错误信封也算失败）。 */
  state: 'ok' | 'error';
  result: ToolResultView;
}

/**
 * 投影工具结果。
 *
 * 只读工具的载荷里没有内容块，也没有写入回执，所以结果视图只有正文、错误文案与结构化
 * 载荷三条通道：正文是载荷的 JSON，错误文案取 `{ error: { code, message } }` 信封，
 * `data` 是载荷本体（前端按 `toolName + data.kind` 路由到视图）。
 */
export function toolOutcome(result: unknown, isError: boolean): ToolOutcome {
  const envelope = envelopeOf(result);
  const failed = isError || envelope.isError === true;
  const { text, truncated } = resultText(envelope);
  /**
   * 结构化载荷：信封是 `{ value, cached? }`（`blueprint.ts` 的 `toolResult({ value }, …)`），
   * 所以这里与 `contentResultOf` 用同一种解包——取 `record(...)['value']`，取不到才退回整份
   * `details`。解包不是裁剪：`cached` 这类包装字段本来就不属于工具结果。
   *
   * 不做深度脱敏的前提：`data` 只承载 6 个只读查询工具的结果，这些工具不接触凭据；字符串级
   * `redact()` 仍作用在 `text` / `errorText` 上（见 `session.ts` 的 `sanitizeResult`）。
   */
  const raw = envelope.details ?? envelope.structuredContent;
  const payload = record(raw).value ?? raw;
  const view: ToolResultView = {
    blocks: [],
    isError: failed,
    ...(text.trim() === '' ? {} : { text }),
    ...(truncated ? { truncated: true } : {}),
    ...(failed
      ? {
          errorText: failedText(
            envelope.details ?? envelope.structuredContent,
            text,
            contentTextOf(envelope)
          )
        }
      : {}),
    ...(payload === undefined ? {} : { data: payload })
  };
  return { state: failed ? 'error' : 'ok', result: view };
}

/** 工具结果 → 正文内容块；非展示工具或结果不完整时返回 undefined */
export function contentResultOf(
  toolName: string,
  result: unknown,
  isError: boolean
): MessageBlock[] | undefined {
  const spec = toolSpec(toolName);
  if (spec.contentResult !== true || spec.contentKind === undefined) return undefined;
  if (isError) return undefined;

  const envelope = envelopeOf(result);
  if (envelope.isError === true) return undefined;

  const value = record(envelope.details ?? envelope.structuredContent).value;
  const props = record(value).props;
  if (!isRecord(props) && !Array.isArray(props)) return undefined;

  return [{ type: spec.contentKind, props } as unknown as MessageBlock];
}
