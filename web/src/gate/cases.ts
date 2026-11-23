import generated from '../components/content/content-cards.generated.json';
import { advanceFrame } from '../store/pacing';
import { INITIAL_SCALARS, INITIAL_STREAM_STATE, mergeItems, streamReducer } from '../store/reducers/stream';
import type { LabCard, LabField } from '../types/lab';
import type { ChatScalarsView, ContentBlockView, ReasoningItemView, ServerEvent, ToolItemView, TranscriptItemView } from '../types/protocol';
import {
  draftFromPayload, draftOf, parseRawJson, payloadOf, withOmitted, withValue,
} from '../utils/labDraft';
import { projectTurns } from '../utils/turns';
import { liveProcessTitle, settledProcessTitle, summarizeProcess } from '../utils/process';
import type { GateAssert, GateCase, GateOwner } from './engine';

/**
 * 测试台的用例数据：**页面与 vitest 共用这一份**。
 *
 * 三条口径（都是定稿的决定，不是顺手）：
 * 1. **断言只读 `GateContext`**（`html` 与 `facts`），不碰 React DOM、不碰文件系统——同一份
 *    断言在浏览器里点一下、和在 `vitest run` 里跑一次，含义完全一样；
 * 2. **`label` / `expect` / `actual` 中文，`id` 英文**：中文是给人看的（测试页、失败输出），
 *    英文 `id` 是给机器与后续报告对表用的；
 * 3. **一条断言只回答一个问题**：所以「有兜底」与「有可读说明」分开两条，不合并成一条
 *    「看起来对不对」。
 *
 * 页面能跑其中 62 条（48 契约 + 2 信封 + 6 投影 + 6 实验室 reducer）。剩下 9 条要 DOM / 文件系统 /
 * 进程（信封第三条、交互 4、产物 2、宿主 2），挂在各自专门的测试文件里，见 `web/docs/testing.md`。
 */

/* ============================================================
 * 一、载荷派生：从生成物里的例值出发，四种输入各算一份
 * ------------------------------------------------------------
 * 「合法」是唯一的事实来源（`draftOf` + `payloadOf`，与卡片实验室同一套组装逻辑）；
 * 另外三种都从它派生，所以改了生成物，四条输入会一起跟着变，不会有一条悄悄失效。
 * ============================================================ */

const CARDS: readonly LabCard[] = (generated as unknown as { cards: LabCard[] }).cards;

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 载荷根。数组根（`TagCloud`）的字段描述的是**一个元素**，删改之后要重新包回数组。 */
interface PayloadRoot {
  readonly record: JsonRecord;
  readonly rebuild: (record: JsonRecord) => unknown;
}

function rootOf(payload: unknown): PayloadRoot {
  if (Array.isArray(payload)) {
    const first: unknown = payload[0];
    return { record: isRecord(first) ? { ...first } : {}, rebuild: record => [record] };
  }
  return { record: isRecord(payload) ? { ...payload } : {}, rebuild: record => record };
}

function cardOf(kind: string): LabCard {
  const found = CARDS.find(card => card.kind === kind);
  if (found === undefined) throw new Error(`content-cards.generated.json 里没有 ${kind}。`);
  return found;
}

/** 合法载荷：例值组装出来的那一份。组装不出来说明生成物本身坏了，直接抛。 */
function legalPayload(card: LabCard): unknown {
  const result = payloadOf(card, draftOf(card));
  if (!result.ok) throw new Error(`${card.kind} 的例值组装不出合法载荷：${result.reason}`);
  return result.payload;
}

/**
 * 空载荷：字符串 → `''`、数字 → `0`、布尔 → `false`、数组 → `[]`。
 *
 * 刻意**从合法载荷派生**而不是用空草稿组装：必填字段的空串会让 `payloadOf` 报「必填字段为空」，
 * 那样得到的不是「空载荷」而是「组装失败」，测的就不是组件了。
 */
function emptyPayload(legal: unknown): unknown {
  const blank = (value: unknown): unknown => {
    if (typeof value === 'string') return '';
    if (typeof value === 'number') return 0;
    if (typeof value === 'boolean') return false;
    if (Array.isArray(value)) return [];
    return value;
  };
  if (Array.isArray(legal)) return [];
  return Object.fromEntries(Object.entries(legal as JsonRecord).map(([key, value]) => [key, blank(value)]));
}

/**
 * 缺必填：删一个**必然被读到的**必填字段。
 *
 * 顺序有两层理由：
 * 1. 先找「数组字段第一项里的必填子字段」（文档举的例子就是 `items[0].name`）——顶层结构性
 *    数组（`items` / `rows` / `links`）本身不能删，删了组件会整块退到兜底，那不是「降级」；
 * 2. 没有数组字段时才删顶层必填字段（`Callout.text`、`QuoteBlock.text` 这类）。
 *
 * 注意**不能**用 `withOmitted` 删：它对 `optional` 才生效，必填字段勾上缺省也照发（见
 * `utils/labDraft.ts` 的口径），所以要直接 `delete` 载荷里的键。
 */
interface Variant {
  readonly payload: unknown;
  /** 这一跑到底动了什么，写进中列的 `note` 与用例标题。 */
  readonly where: string;
}

function missingRequiredPayload(card: LabCard, legal: unknown): Variant {
  const root = rootOf(legal);
  for (const field of card.fields) {
    const value = root.record[field.key];
    if (!Array.isArray(value)) continue;
    const first: unknown = value[0];
    if (!isRecord(first)) continue;
    const present = (field.itemFields ?? []).filter(item => !item.optional && item.key in first);
    // 优先削**显示用**的文本字段（文档举的例子就是 `items[0].name`），而不是 `id` 这类身份字段：
    // 身份字段一缺，组件只能用空值当 React key，页面上会出现「两个子节点同一个 key」的告警，
    // 那是另一种故障（结构重复），不该混进「缺必填」这条用例里。
    const sub = present.find(item => item.kind === 'text') ?? present[0];
    if (sub === undefined) continue;
    const patched: JsonRecord = { ...first };
    delete patched[sub.key];
    const next: JsonRecord = { ...root.record, [field.key]: [patched, ...value.slice(1)] };
    return { payload: root.rebuild(next), where: `${field.key}[0].${sub.key}` };
  }

  const top: LabField | undefined = card.fields.find(field => !field.optional && field.key in root.record);
  if (top === undefined) {
    // 一个必填字段都没有（`ProgressView`）：退而删第一个字段，仍然验「少一个键还能渲染」。
    const any: LabField | undefined = card.fields[0];
    if (any === undefined) throw new Error(`${card.kind} 没有任何字段，无法派生「缺必填」。`);
    const next: JsonRecord = { ...root.record };
    delete next[any.key];
    return { payload: root.rebuild(next), where: any.key };
  }
  const next: JsonRecord = { ...root.record };
  delete next[top.key];
  return { payload: root.rebuild(next), where: top.key };
}

/**
 * 类型错：把**结构性位置**换成字符串。
 *
 * 优先换「必填的数组字段」（`items` / `rows` / `columns` …），因为那才是各组件判「整块不可
 * 渲染」的依据；没有必填数组时才换根。为什么要看 `required`：可选数组被换成字符串时，组件
 * 的既定行为是**局部降级**（`ProgressView.episodes` 就是这样），期望「出现兜底」会写错。
 */
function wrongTypePayload(card: LabCard, legal: unknown): Variant {
  if (Array.isArray(legal)) return { payload: '这不是一个数组', where: '根' };
  const record = isRecord(legal) ? legal : {};
  const structural = card.fields.find(field => !field.optional && Array.isArray(record[field.key]));
  if (structural !== undefined) {
    return { payload: { ...record, [structural.key]: '这不是一个数组' }, where: structural.key };
  }
  return { payload: '这不是一个对象', where: '根' };
}

/** 关键文案：生成物里第一个 `kind === 'text'` 且值非空的字段（H2 定稿）。 */
function keyTextField(card: LabCard): LabField | undefined {
  return card.fields.find(field => field.kind === 'text' && field.value !== '');
}

/* ============================================================
 * 二、断言工厂：同类问题只写一次，失败时的中文措辞也只有一个来源
 * ============================================================ */

function blockOf(card: LabCard, payload: unknown): ContentBlockView {
  // 载荷是刻意构造的（空 / 缺键 / 类型错），在这里一次性让类型让路，而不是每处 `as`。
  return { type: card.kind, pending: false, props: payload } as ContentBlockView;
}

const NO_FALLBACK: GateAssert = {
  id: 'no-fallback',
  label: '没有退化成整块兜底',
  expect: '渲染结果里不含 contentFallback',
  check: context => ({
    pass: !context.html.includes('contentFallback'),
    actual: context.html.includes('contentFallback')
      ? '落在了 ContentRaw 兜底块上（整块不可渲染）'
      : '局部降级，界面仍有内容',
  }),
};

const HAS_FALLBACK: GateAssert = {
  id: 'fallback',
  label: '整块退到兜底出口',
  expect: '渲染结果里含 contentFallback',
  check: context => ({
    pass: context.html.includes('contentFallback'),
    actual: context.html.includes('contentFallback')
      ? '退到了 ContentRaw（这是类型错该有的形态）'
      : '仍然按正常形态渲染了',
  }),
};

/* ============================================================
 * 三、组件契约：12 kind × 4 输入 = 48 条
 * ============================================================ */

function componentOwners(): readonly GateOwner[] {
  return CARDS.map(card => ({
    group: 'component',
    id: `component:${card.kind}`,
    name: card.name,
    kindName: card.kind,
  }));
}

function contractCases(card: LabCard): readonly GateCase[] {
  const legal = legalPayload(card);
  const keyField = keyTextField(card);
  const keyText = keyField?.value ?? '';
  const missing = missingRequiredPayload(card, legal);
  const wrong = wrongTypePayload(card, legal);
  const owner = `component:${card.kind}`;
  const withPreview = (payload: unknown): { preview: ContentBlockView } => ({ preview: blockOf(card, payload) });

  return [
    {
      id: `component:${card.kind}/legal`,
      owner,
      title: `${card.name}：合法载荷完整渲染`,
      intent: '合法载荷必须真的把内容渲染出来；关键文案没出现，等于这块内容在界面上丢了',
      ...withPreview(legal),
      build: env => {
        const html = env.renderBlock(blockOf(card, legal));
        return { html, facts: { keyText }, note: '生成物里的例值（与卡片实验室「默认」同一份）' };
      },
      asserts: [
        {
          id: 'key-text',
          label: '关键文案出现在渲染结果里',
          expect: `渲染结果里含「${keyText}」`,
          check: context => ({
            pass: keyText !== '' && context.html.includes(keyText),
            actual: context.html.includes(keyText) ? `已包含「${keyText}」` : `没有找到「${keyText}」`,
          }),
        },
        NO_FALLBACK,
      ],
    },
    {
      id: `component:${card.kind}/empty`,
      owner,
      title: `${card.name}：空载荷仍然成块`,
      intent: '字段都空、都为零、数组都为空时，组件不该整块消失或退到原始数据',
      ...withPreview(emptyPayload(legal)),
      build: env => {
        const html = env.renderBlock(blockOf(card, emptyPayload(legal)));
        return { html, facts: {}, note: '字符串→\'\'、数字→0、布尔→false、数组→[]' };
      },
      asserts: [NO_FALLBACK],
    },
    {
      id: `component:${card.kind}/missing-required`,
      owner,
      title: `${card.name}：缺必填（${missing.where}）只降级`,
      intent: '少一个必填字段是局部降级，不是整块不可渲染；退到兜底说明降级分支写漏了',
      ...withPreview(missing.payload),
      build: env => {
        const html = env.renderBlock(blockOf(card, missing.payload));
        return { html, facts: {}, note: `删掉必填字段 ${missing.where}` };
      },
      asserts: [NO_FALLBACK],
    },
    {
      id: `component:${card.kind}/wrong-type`,
      owner,
      title: `${card.name}：${wrong.where}换成字符串要退到兜底`,
      intent: '结构性位置拿到的不是结构体时，唯一诚实的出口是原始数据兜底——硬渲染只会白屏或错位',
      ...withPreview(wrong.payload),
      build: env => {
        const html = env.renderBlock(blockOf(card, wrong.payload));
        return { html, facts: {}, note: `${wrong.where} 换成「这并不是…」（字符串）` };
      },
      asserts: [HAS_FALLBACK],
    },
  ];
}

/* ============================================================
 * 四、信封：3 条
 * ============================================================ */

/** `pending: true` 与载荷无关：骨架、并且不许出现组件本体。 */
const PENDING_BLOCK: ContentBlockView = {
  type: 'Callout',
  pending: true,
  props: { tone: 'success', text: '载荷还在路上' },
} as ContentBlockView;

/** 注册表外的 kind：没有可依据的载荷语义，整块丢弃。 */
const UNKNOWN_BLOCK = { type: 'NotARealKind', pending: false, props: {} } as unknown as ContentBlockView;

/**
 * 渲染期抛错的块。
 *
 * 用取值即抛的 getter 而不是「坏载荷」：坏载荷走的是各组件的降级分支（那 48 条已经覆盖），
 * 这里要验的是**漏网异常**——组件判定写漏一个分支、在渲染期才炸时有没有兜底。
 *
 * **每次都抛，不能只抛第一次**：React 接住异常之后会重试一次子树，如果重试成功，它就会把这一块
 * 正常渲染出来（实测：兜底块不见了，断言「含 contentFallback」直接失败）。要验的是「持续失败时
 * 有没有兜底」，所以这个 getter 必须一直坏。
 */
const throwingBlock = {
  type: 'Callout',
  pending: false,
  props: {
    get tone(): string { throw new Error('测试注入：渲染期抛错'); },
    text: '这条载荷会在渲染期抛错',
  },
} as unknown as ContentBlockView;

function envelopeCases(): readonly GateCase[] {
  return [
    {
      id: 'envelope/pending',
      owner: 'scenario:envelope',
      title: '载荷未到时渲染骨架，不渲染组件本体',
      intent: '骨架与降级是两件事：还没到的载荷不判定、也不显示任何提示',
      preview: PENDING_BLOCK,
      build: env => {
        const html = env.renderBlock(PENDING_BLOCK);
        return { html, facts: {}, note: '同一份合法载荷，只把 pending 置为 true' };
      },
      asserts: [
        {
          id: 'skeleton',
          label: '出现骨架',
          expect: '渲染结果里含 contentSkeleton',
          check: context => ({
            pass: context.html.includes('contentSkeleton'),
            actual: context.html.includes('contentSkeleton') ? '骨架已渲染' : '没有骨架',
          }),
        },
        {
          id: 'no-body',
          label: '没有渲染组件本体',
          expect: '渲染结果里不含 contentCallout',
          check: context => ({
            pass: !context.html.includes('contentCallout'),
            actual: context.html.includes('contentCallout') ? '骨架期也渲染了组件本体' : '只有骨架',
          }),
        },
      ],
    },
    {
      id: 'envelope/unknown-kind',
      owner: 'scenario:envelope',
      title: '注册表外的 kind 整块丢弃',
      intent: '未知类型没有可依据的载荷语义，必须返回 null，而不是把脏数据塞给组件',
      build: env => {
        const html = env.renderBlock(UNKNOWN_BLOCK);
        return { html, facts: {}, note: 'type="NotARealKind"（注册表里没有）' };
      },
      asserts: [
        {
          id: 'empty-html',
          label: '输出为空串',
          expect: 'html === ""',
          check: context => ({
            pass: context.html === '',
            actual: context.html === '' ? '空（未渲染任何节点）' : `输出了 ${context.html.length} 个字符`,
          }),
        },
      ],
    },
    {
      id: 'envelope/throwing-component',
      owner: 'scenario:envelope',
      title: '组件渲染期抛错时有兜底块',
      intent: '判定写漏一个分支就会在渲染期炸；没有这层兜底，一处异常会炸掉整个会话流',
      // 刻意**不给预览**：这一块的载荷就是用来炸的，预览它只会在控制台里刷一屏预期内的错误。
      // 也刻意**不在页面上跑**：见 `GateCase.pageRunnable` 的注释——在运行中的页面里挂一个故意
      // 抛错的组件会打乱 React 的恢复流程，所以这条只在 jsdom（`content.test.ts`）里跑。
      pageRunnable: false,
      pageSkipReason: '错误边界要真实挂载：在运行中的页面里渲染故意抛错的组件会打乱 React 的恢复流程，这条由 npm run test 在 jsdom 里跑。',
      build: async env => {
        // 关键：错误边界在 `renderToStaticMarkup` 下不生效，必须真实挂载（见 `gate/env.ts`）。
        const html = await env.mountBlock(throwingBlock);
        return { html, facts: {}, note: 'Callout 的 tone 用取值即抛的 getter 注入异常' };
      },
      asserts: [
        HAS_FALLBACK,
        {
          id: 'readable',
          label: '兜底块给出了可读说明',
          expect: '文案里含「数据不完整」',
          check: context => ({
            pass: context.html.includes('数据不完整'),
            actual: context.html.includes('数据不完整') ? '有一句人话说明' : '只有兜底结构、没有说明',
          }),
        },
      ],
    },
  ];
}

/* ============================================================
 * 五、状态投影：6 条
 * ------------------------------------------------------------
 * 全部是纯函数（`streamReducer` / `mergeItems` / `projectTurns` / `summarizeProcess` /
 * `liveProcessTitle` / `settledProcessTitle`），不渲染 DOM——这一层要防的是「帧怎么变成界面」，
 * 不是「界面长什么样」。
 * ============================================================ */

type StreamFrame = Extract<ServerEvent, { type: 'state' }>;
type DeltaFrame = Extract<ServerEvent, { type: 'stream' }>;
type DeltaScalars = DeltaFrame['delta']['scalars'];

const SESSION_ID = 'sess_projection';

function scalars(patch: Partial<ChatScalarsView>): ChatScalarsView {
  return { ...INITIAL_SCALARS, ...patch };
}

function deltaScalars(patch: Partial<DeltaScalars>): DeltaScalars {
  const merged: ChatScalarsView = { ...INITIAL_SCALARS, ...patch, liveContent: [], liveThinking: '' };
  const { liveContent, liveThinking, ...rest } = merged;
  // 两处 `void` 是刻意的：`liveContent` / `liveThinking` 不属于增量帧的标量，这里只是把
  // 它们从整份标量里剔掉（解构是最省事又不会漏字段的写法，硬写一份 `Omit` 会随协议漂移）。
  void liveContent;
  void liveThinking;
  return rest;
}

function userItem(id: number, text: string): TranscriptItemView {
  return { kind: 'user', id, version: 1, text };
}

function noticeItem(id: number, text: string): TranscriptItemView {
  return { kind: 'notice', id, version: 1, text };
}

function assistantItem(id: number, turn: number, text: string): TranscriptItemView {
  return { kind: 'assistant', id, version: 1, turn, step: 1, content: [{ type: 'text', text }] };
}

function reasoningItem(id: number, turn: number, text: string, state: 'running' | 'done' = 'done'): ReasoningItemView {
  return { kind: 'reasoning', id, version: 1, turn, step: 1, text, state, startedAt: 1_000, endedAt: state === 'done' ? 2_000 : 0 };
}

function toolItem(id: number, turn: number, state: 'running' | 'ok', summary: string): ToolItemView {
  return {
    kind: 'tool',
    id,
    version: state === 'running' ? 1 : 2,
    turn,
    step: 1,
    callId: `call_${id}`,
    name: 'search_subjects',
    title: '搜索条目',
    family: 'search',
    summary,
    state,
    access: 'read',
    startedAt: 1_000,
    endedAt: state === 'running' ? 0 : 1_640,
    durationMs: state === 'running' ? 0 : 640,
  };
}

function turnItem(turn: number, status: 'open' | 'completed'): TranscriptItemView {
  return {
    kind: 'turn',
    id: 900 + turn,
    version: 1,
    turn,
    startedAt: 1_000,
    endedAt: status === 'open' ? 0 : 9_000,
    status,
    messageCount: 1,
    toolCallCount: 1,
  };
}

function frameOf(patch: {
  instanceId: string;
  revision: number;
  items: TranscriptItemView[];
  state: ChatScalarsView;
  full?: boolean;
}): StreamFrame {
  return {
    type: 'state',
    instanceId: patch.instanceId,
    revision: patch.revision,
    full: patch.full ?? false,
    items: patch.items,
    state: patch.state,
  };
}

/** 首帧：**内容在首帧自带条目**（不是分成两帧），验的是「第一帧就把条目落到界面上」。 */
function firstFrameCase(): GateCase {
  const items = [userItem(1, '轻音少女好看吗'), noticeItem(2, '已载入会话历史')];
  const frame = frameOf({
    instanceId: 'inst_first',
    revision: 0,
    items,
    state: scalars({ ready: true, status: '会话已就绪', sessionId: SESSION_ID }),
  });
  return {
    id: 'projection/first-frame',
    owner: 'scenario:session',
    title: '首帧自愈：条目与标量一次到位',
    intent: '首帧必须把条目整体铺上、把 ready 与状态行改成宿主说的那句；否则界面停在「正在准备会话」',
    // 跑之前是空会话：初始 state 里一条条目都没有，这一句就是「界面还没收到帧」。
    conversation: [],
    build: () => {
      const next = streamReducer(INITIAL_STREAM_STATE, { type: 'stream/frame', frame });
      return {
        html: '',
        facts: { count: next.items.length, ready: next.ready, status: next.status, expected: frame.state.status },
        note: 'revision 0 的首帧，带 2 条条目；初始 state 的 instanceId 为空',
        conversation: next.items,
      };
    },
    asserts: [
      {
        id: 'items',
        label: '条目一次到位',
        expect: 'items.length === 2',
        check: context => ({
          pass: context.facts.count === 2,
          actual: `items.length = ${String(context.facts.count)}`,
        }),
      },
      {
        id: 'scalars',
        label: 'ready 与状态行都取自帧',
        expect: 'ready === true 且 status 等于帧里的文案',
        check: context => ({
          pass: context.facts.ready === true && context.facts.status === context.facts.expected,
          actual: `ready = ${String(context.facts.ready)}，status = ${String(context.facts.status)}`,
        }),
      },
    ],
  };
}

/** 增量收敛：两段 delta 追加之后，显示区正好是两段拼起来的全文，不多不少。 */
function deltaCase(): GateCase {
  const base = frameOf({
    instanceId: 'inst_delta',
    revision: 1,
    items: [],
    state: scalars({ ready: true, sessionId: SESSION_ID, liveContent: [{ type: 'text', text: '' }] }),
  });
  const delta = (revision: number, append: string): DeltaFrame => ({
    type: 'stream',
    instanceId: 'inst_delta',
    revision,
    delta: {
      text: { index: 0, delta: append },
      thinking: '',
      scalars: deltaScalars({ ready: true, sessionId: SESSION_ID }),
    },
  });
  const pieces = ['轻音', '少女'];
  return {
    id: 'projection/delta',
    owner: 'scenario:session',
    title: '增量帧收敛成全量正文',
    intent: '增量只追加；丢字或多字都说明下标/基准算错了，屏幕上就是断句或重复',
    // 跑之前是那个空文本块：增量帧还没到，屏幕上什么都没有。
    conversation: [assistantItem(1, 1, '')],
    build: () => {
      let state = streamReducer(INITIAL_STREAM_STATE, { type: 'stream/frame', frame: base });
      for (const [index, piece] of pieces.entries()) {
        state = streamReducer(state, { type: 'stream/delta', frame: delta(index + 2, piece) });
      }
      // 增量只更新「摊平目标」，屏幕上的那一份由 `advanceFrame` 推进（`store/pacing.ts`）：
      // 断言必须落在 `displayedContent` 上，否则验的是中间值、不是用户看到的东西。
      for (let guard = 0; guard < 64; guard += 1) {
        const next = advanceFrame(state.pacedTarget, state.displayedContent, 8);
        if (next === null) break;
        state = streamReducer(state, { type: 'stream/paced', content: next });
      }
      const head = state.displayedContent[0];
      return {
        html: '',
        facts: {
          blocks: state.displayedContent.length,
          text: head !== undefined && head.type === 'text' ? head.text : '',
        },
        note: '一帧全量（空文本块）+ 两帧增量：「轻音」「少女」，再推进显示',
        // 跑之后：同一个空文本块变成了「轻音少女」。屏幕上多出来的字就是增量算对的样子。
        conversation: [assistantItem(1, 1, head !== undefined && head.type === 'text' ? head.text : '')],
      };
    },
    asserts: [
      {
        id: 'text',
        label: '拼出来的正文与两段之和一致',
        expect: `文本 === "${pieces.join('')}"`,
        check: context => ({
          pass: context.facts.text === pieces.join(''),
          actual: `文本 = "${String(context.facts.text)}"`,
        }),
      },
      {
        id: 'blocks',
        label: '没有多出文本块',
        expect: 'displayedContent.length === 1',
        check: context => ({
          pass: context.facts.blocks === 1,
          actual: `displayedContent.length = ${String(context.facts.blocks)}`,
        }),
      },
    ],
  };
}

/** 条目合并：同一个 id 分两批到达，原地替换而不是追成两条。 */
function mergeCase(): GateCase {
  const running = toolItem(7, 1, 'running', '关键词：轻音');
  const done = toolItem(7, 1, 'ok', '关键词：轻音');
  /** 跑之前：只有进行中那一条。 */
  const before = mergeItems([], [running]);
  return {
    id: 'projection/merge-items',
    owner: 'scenario:session',
    title: '同 id 条目原地更新',
    intent: '工具从进行中变完成要原地替换；写成追加会让同一张卡片出现两次、且永远卡在进行中',
    conversation: before,
    build: () => {
      const first = mergeItems([], [running]);
      const second = mergeItems(first, [done]);
      const head = second[0];
      return {
        html: '',
        facts: { count: second.length, state: head !== undefined && head.kind === 'tool' ? head.state : '（空）' },
        note: '同一 id 分两批喂入：running(version 1) → ok(version 2)',
        // 跑之后：还是那一条卡片，状态从「进行中」变成「完成」。数量不变才说明是原地更新。
        conversation: second,
      };
    },
    asserts: [
      {
        id: 'count',
        label: '条目数仍然是 1',
        expect: 'length === 1',
        check: context => ({
          pass: context.facts.count === 1,
          actual: `length = ${String(context.facts.count)}`,
        }),
      },
      {
        id: 'state',
        label: '状态被替换成新的 ok',
        expect: "state === 'ok'",
        check: context => ({
          pass: context.facts.state === 'ok',
          actual: `state = ${String(context.facts.state)}`,
        }),
      },
    ],
  };
}

/**
 * 轮次分组：条目按 kind 归到「过程区 / 正文区」，因此渲染时过程区一定在正文之前。
 *
 * **输入刻意交错**（assistant → reasoning → tool → assistant）：如果只按顺序喂「先过程后正文」，
 * 那条断言就变成「我写的输入长什么样」——任何实现都会通过（白给型断言，见
 * `web/docs/testing.md` 第三节）。交错之后，只有**按 kind 分类**的实现才能把两条过程条目都归到
 * 过程区、两条正文都归到正文区。
 */
function turnGroupCase(): GateCase {
  const items = [
    turnItem(1, 'completed'),
    userItem(2, '帮我看看轻音'),
    assistantItem(5, 1, '我先查一下。'),
    reasoningItem(3, 1, '先想一下要不要搜索'),
    toolItem(4, 1, 'ok', '关键词：轻音'),
    assistantItem(6, 1, '轻音少女是 2009 年的动画。'),
  ];
  return {
    id: 'projection/turns',
    owner: 'scenario:session',
    title: '轮次分组：过程与正文按 kind 归类',
    intent: '过程条目必须全部归到过程区（渲染在正文之前），否则回答中间会插进工具行；顺序不该由输入顺序决定',
    /** 跑之前：宿主下发的原始顺序（过程与正文交错）。 */
    conversation: items,
    build: () => {
      const groups = projectTurns(items);
      const group = groups[0];
      const processIds = group?.process.map(item => item.id) ?? [];
      const bodyIds = group?.body.map(item => item.id) ?? [];
      return {
        html: '',
        facts: {
          groups: groups.length,
          processIds: processIds.join(','),
          bodyIds: bodyIds.join(','),
        },
        note: 'turn → user → assistant → reasoning → tool → assistant（过程与正文交错喂入）；跑前跑后画面一致就是预期——归类发生在渲染层，交错的输入顺序漏不到界面上',
        // 跑之后：同一批条目按归类重排——轮次与用户气泡留在原位，过程全部提前、正文全部靠后。
        // 保留 turn / user 是刻意的：否则跑后那一屏会连「这一轮是谁问的」都没有，看起来像渲染
        // 变差了；这条用例守的是「过程与正文的先后」，不是「轮次元数据可以丢」。
        conversation: [
          ...items.filter(item => item.kind === 'turn' || item.kind === 'user'),
          ...(group?.process ?? []),
          ...(group?.body ?? []),
        ],
      };
    },
    asserts: [
      {
        id: 'groups',
        label: '分成 1 个轮次',
        expect: 'groups.length === 1',
        check: context => ({
          pass: context.facts.groups === 1,
          actual: `groups.length = ${String(context.facts.groups)}`,
        }),
      },
      {
        id: 'classify',
        label: '交错输入下过程与正文按 kind 归类',
        expect: '过程区是 [3, 4]（reasoning + tool），正文区是 [5, 6]（两条 assistant）',
        check: context => ({
          pass: context.facts.processIds === '3,4' && context.facts.bodyIds === '5,6',
          actual: `过程区 = [${String(context.facts.processIds)}]，正文区 = [${String(context.facts.bodyIds)}]`,
        }),
      },
    ],
  };
}

/** 过程组标题：运行中要说「正在做什么」，结束后要报计数。 */
function processTitleCase(): GateCase {
  const running = summarizeProcess([
    reasoningItem(11, 1, '先确认是不是这部番', 'running'),
    toolItem(12, 1, 'ok', '关键词：轻音'),
  ]);
  const done = summarizeProcess([
    toolItem(13, 2, 'ok', '关键词：轻音'),
    toolItem(14, 2, 'ok', '关键词：京阿尼'),
  ]);
  /**
   * 两轮会话：第一轮还在跑（思考 running + 搜索 ok），第二轮已结束（2 条搜索）。
   *
   * 第二轮的轮次条目刻意让 `endedAt === startedAt`：`TurnProcessBar` 只有在「真的花过时间」时
   * 才显示「已完成，用时 X」，否则回落到 `settledProcessTitle` 的计数——这里要看的正是那个计数。
   */
  const doneTurn: TranscriptItemView = {
    kind: 'turn',
    id: 902,
    version: 1,
    turn: 2,
    startedAt: 1_000,
    endedAt: 1_000,
    status: 'completed',
    messageCount: 1,
    toolCallCount: 2,
  };
  const conversation: readonly TranscriptItemView[] = [
    turnItem(1, 'open'),
    reasoningItem(11, 1, '先确认是不是这部番', 'running'),
    toolItem(12, 1, 'ok', '关键词：轻音'),
    doneTurn,
    toolItem(13, 2, 'ok', '关键词：轻音'),
    toolItem(14, 2, 'ok', '关键词：京阿尼'),
  ];
  return {
    id: 'projection/process-title',
    owner: 'scenario:session',
    title: '过程组标题：运行中说「正在」，结束后报计数',
    intent: '过程组默认折叠，标题是它唯一的信息；运行中不说「正在」、结束不报计数，这一栏就等于没有',
    // 标题就在这两组过程区里：第一组说「正在…」，第二组说「2 项搜索」。
    conversation,
    build: () => ({
      html: '',
      facts: { live: liveProcessTitle(running), settled: settledProcessTitle(done) },
      note: '运行中：1 条思考（running）+ 1 条搜索（ok）；结束后：2 条搜索',
      conversation,
    }),
    asserts: [
      {
        id: 'live',
        label: '运行中的标题含「正在」',
        expect: 'liveProcessTitle 里含「正在」',
        check: context => ({
          pass: String(context.facts.live).includes('正在'),
          actual: `标题 = 「${String(context.facts.live)}」`,
        }),
      },
      {
        id: 'settled',
        label: '结束后的标题含计数',
        expect: '标题里含「2 项」',
        check: context => ({
          pass: String(context.facts.settled).includes('2 项'),
          actual: `标题 = 「${String(context.facts.settled)}」`,
        }),
      },
    ],
  };
}

/** 断线收口：fatal 之后状态行要说明发生了什么，且不许留下还在转圈的条目。 */
function fatalCase(): GateCase {
  const frame = frameOf({
    instanceId: 'inst_fatal',
    revision: 3,
    items: [userItem(21, '看看进度'), toolItem(22, 2, 'running', '关键词：轻音')],
    state: scalars({ ready: true, busy: true, sessionId: SESSION_ID, status: '正在搜索' }),
  });
  const message = '连接中断：宿主已停止，本次回答没有完成';
  return {
    id: 'projection/fatal',
    owner: 'scenario:session',
    title: '断线收口：状态说明白了，转圈的条目收口',
    intent: '宿主不在了就不会再有后续帧来改状态；留着 running 会让一张工具卡永远转圈',
    // 跑之前：工具卡在跑（图标转圈），状态行还写着「正在搜索」。
    conversation: frame.items,
    build: () => {
      const streamed = streamReducer(INITIAL_STREAM_STATE, { type: 'stream/frame', frame });
      const next = streamReducer(streamed, { type: 'stream/fatal', message });
      const stuck = next.items.filter(item => item.kind === 'tool' && (item.state === 'running' || item.state === 'waiting'));
      return {
        html: '',
        facts: { status: next.status, stuck: stuck.length, connected: next.connected },
        note: '先跑一帧（工具在跑、busy 为真），再发 fatal',
        // 跑之后：同一张工具卡变成「结果待核实」（`unknown`），不再转圈。
        conversation: next.items,
      };
    },
    asserts: [
      {
        id: 'status',
        label: '状态行就是 fatal 的文案',
        expect: `status === "${message}"`,
        check: context => ({
          pass: context.facts.status === message,
          actual: `status = 「${String(context.facts.status)}」`,
        }),
      },
      {
        id: 'no-running',
        label: '没有条目停在 running',
        expect: '没有 state 为 running/waiting 的工具条目',
        check: context => ({
          pass: context.facts.stuck === 0,
          actual: `仍在 running/waiting 的条目数 = ${String(context.facts.stuck)}`,
        }),
      },
    ],
  };
}

/* ============================================================
 * 六、卡片实验室：reducer 6 条（纯函数）
 * ------------------------------------------------------------
 * 交互那 4 条要 DOM，在 `lab.interaction.test.tsx` 里；这里只测「草稿 ⇄ 载荷」。
 * ============================================================ */

function labCases(): readonly GateCase[] {
  const card = cardOf('Callout');
  const owner = 'scenario:lab';
  const optional = card.fields.find(field => field.optional);
  // 改值挑 `text`：`tone` 是枚举（改成任意字符串会落到 `readChoice` 的降级分支，那是另一件事）。
  const editField = card.fields.find(field => field.kind === 'text' && !field.optional);
  const required = card.fields.find(field => !field.optional);
  if (optional === undefined || required === undefined || editField === undefined) {
    throw new Error('Callout 的字段元数据不符合预期。');
  }
  const legal = payloadOf(card, draftOf(card));
  if (!legal.ok) throw new Error(`Callout 的例值组装失败：${legal.reason}`);
  const legalPayloadValue = legal.payload as JsonRecord;

  return [
    {
      id: 'lab/draft-to-payload',
      owner,
      title: '草稿组装成载荷',
      intent: '例值必须能原样组装出来；组装层一旦把类型搞错，实验室的预览就全是假象',
      build: () => ({
        html: '',
        facts: {
          tone: legalPayloadValue.tone,
          text: legalPayloadValue.text,
          hasDetail: 'detail' in legalPayloadValue,
        },
        note: 'draftOf(Callout) → payloadOf(...)',
      }),
      asserts: [
        {
          id: 'required',
          label: '必填字段与草稿一致',
          expect: "tone === 'success' 且 text === '已写入 3 项修改'",
          check: context => ({
            pass: context.facts.tone === 'success' && context.facts.text === '已写入 3 项修改',
            actual: `tone = ${String(context.facts.tone)}，text = ${String(context.facts.text)}`,
          }),
        },
        {
          id: 'optional',
          label: '可选字段也带上了',
          expect: '载荷里有 detail',
          check: context => ({
            pass: context.facts.hasDetail === true,
            actual: context.facts.hasDetail === true ? '有 detail' : '没有 detail',
          }),
        },
      ],
    },
    {
      id: 'lab/edit-value',
      owner,
      title: '改字段值生效',
      intent: '改一个字段只该改动那一个键；连带改了别的字段，说明组装时读错了草稿',
      build: () => {
        const edited = withValue(draftOf(card), editField.key, '改过的文案');
        const result = payloadOf(card, edited);
        const record = result.ok && isRecord(result.payload) ? result.payload : {};
        return {
          html: '',
          facts: { ok: result.ok, value: record[editField.key], tone: record.tone },
          note: `withValue(draft, '${editField.key}', '改过的文案')`,
        };
      },
      asserts: [
        {
          id: 'value',
          label: '改动落在载荷里',
          expect: `${editField.key} === '改过的文案'`,
          check: context => ({
            pass: context.facts.value === '改过的文案',
            actual: `${editField.key} = ${String(context.facts.value)}`,
          }),
        },
        {
          id: 'others',
          label: '其它字段没被连带改动',
          expect: "tone 仍然是 'success'",
          check: context => ({
            pass: context.facts.tone === 'success',
            actual: `tone = ${String(context.facts.tone)}`,
          }),
        },
      ],
    },
    {
      id: 'lab/omit-field',
      owner,
      title: '勾「缺省」后键不出现在载荷里',
      intent: '「不传」与「传空串」是两件事；缺省字段漏进载荷，协议那边就分不出用户意图了',
      build: () => {
        const result = payloadOf(card, withOmitted(draftOf(card), optional.key, true));
        const record = result.ok && isRecord(result.payload) ? result.payload : {};
        return {
          html: '',
          facts: { ok: result.ok, hasKey: optional.key in record, hasRequired: required.key in record },
          note: `withOmitted(draft, '${optional.key}', true)`,
        };
      },
      asserts: [
        {
          id: 'omitted',
          label: '可选键被去掉了',
          expect: `载荷里没有 ${optional.key}`,
          check: context => ({
            pass: context.facts.ok === true && context.facts.hasKey === false,
            actual: context.facts.hasKey === true ? `${optional.key} 还在载荷里` : `${optional.key} 已去掉`,
          }),
        },
        {
          id: 'required-kept',
          label: '必填字段照发',
          expect: `载荷里仍有 ${required.key}`,
          check: context => ({
            pass: context.facts.hasRequired === true,
            actual: context.facts.hasRequired === true ? '必填字段在' : '必填字段被漏掉了',
          }),
        },
      ],
    },
    {
      id: 'lab/round-trip',
      owner,
      title: '载荷回填草稿再组装，结果不变',
      intent: '「原始 JSON」来回切一次不能悄悄改数据；往返不等价，用户改的东西就会丢',
      build: () => {
        const again = payloadOf(card, draftFromPayload(card, legal.payload));
        const a = legal.payload as JsonRecord;
        const b = again.ok && isRecord(again.payload) ? again.payload : {};
        const sameKeys = Object.keys(a).length === Object.keys(b).length;
        const sameValues = Object.keys(a).every(key => JSON.stringify(a[key]) === JSON.stringify(b[key]));
        return {
          html: '',
          facts: { sameKeys, sameValues, keys: Object.keys(b).join(',') },
          note: 'draftFromPayload(payloadOf(draft)) → payloadOf(...)',
        };
      },
      asserts: [
        {
          id: 'same-keys',
          label: '键集合一致',
          expect: '两次组装的键数相同',
          check: context => ({
            pass: context.facts.sameKeys === true,
            actual: `第二次载荷的键：${String(context.facts.keys)}`,
          }),
        },
        {
          id: 'same-values',
          label: '每个键的值一致',
          expect: '逐键比较 JSON 文本都相等',
          check: context => ({
            pass: context.facts.sameValues === true,
            actual: context.facts.sameValues === true ? '逐键相等' : '有键的值变了',
          }),
        },
      ],
    },
    {
      id: 'lab/bad-json',
      owner,
      title: '坏 JSON 返回原因而不是抛错',
      intent: '解析失败要以判别联合返回；抛错会让预览区整块白掉，用户看不到自己在改哪',
      build: () => {
        const result = parseRawJson('{"tone": "success", ');
        return {
          html: '',
          facts: { ok: result.ok, reason: result.ok ? '' : result.reason },
          note: 'parseRawJson(\'{"tone": "success", \')（少一个右括号）',
        };
      },
      asserts: [
        {
          id: 'no-throw',
          label: '结果是失败而不是异常',
          expect: 'ok === false 且 reason 非空',
          check: context => ({
            pass: context.facts.ok === false && String(context.facts.reason) !== '',
            actual: `ok = ${String(context.facts.ok)}，reason = 「${String(context.facts.reason)}」`,
          }),
        },
        {
          id: 'reason',
          label: '原因指向 JSON 解析',
          expect: 'reason 里含「JSON」',
          check: context => ({
            pass: String(context.facts.reason).includes('JSON'),
            actual: `reason = 「${String(context.facts.reason)}」`,
          }),
        },
      ],
    },
    {
      id: 'lab/good-json',
      owner,
      title: '好 JSON 解析成载荷',
      intent: '「原始 JSON」是实验室的第二个入口；解析结果不合约时预览就是错的，而且看不出来',
      build: () => {
        const result = parseRawJson('{"tone":"success","text":"来自原始 JSON"}');
        const record = result.ok && isRecord(result.payload) ? result.payload : {};
        return {
          html: '',
          facts: { ok: result.ok, text: record.text },
          note: 'parseRawJson(合法 JSON 文本)',
        };
      },
      asserts: [
        {
          id: 'ok',
          label: '解析成功',
          expect: 'ok === true',
          check: context => ({
            pass: context.facts.ok === true,
            actual: `ok = ${String(context.facts.ok)}`,
          }),
        },
        {
          id: 'text',
          label: '取到了文本字段',
          expect: "text === '来自原始 JSON'",
          check: context => ({
            pass: context.facts.text === '来自原始 JSON',
            actual: `text = ${String(context.facts.text)}`,
          }),
        },
      ],
    },
  ];
}

/* ============================================================
 * 七、汇总：左侧导航的两棵树 + 全部用例
 * ============================================================ */

const SCENARIO_OWNERS: readonly GateOwner[] = [
  { group: 'scenario', id: 'scenario:envelope', name: '内容信封', kindName: 'ContentBlock' },
  { group: 'scenario', id: 'scenario:session', name: '会话投影', kindName: 'streamReducer' },
  { group: 'scenario', id: 'scenario:lab', name: '卡片实验室', kindName: 'labDraft' },
];

export const OWNERS: readonly GateOwner[] = [...componentOwners(), ...SCENARIO_OWNERS];

/** 63 条：48 契约 + 3 信封 + 6 投影 + 6 实验室；其中信封第三条标了 `pageRunnable: false`。 */
export const CASES: readonly GateCase[] = [
  ...CARDS.flatMap(card => contractCases(card)),
  ...envelopeCases(),
  firstFrameCase(),
  deltaCase(),
  mergeCase(),
  turnGroupCase(),
  processTitleCase(),
  fatalCase(),
  ...labCases(),
];

/** 某个 owner 下有几条用例。 */
export function casesOf(owner: string): readonly GateCase[] {
  return CASES.filter(testCase => testCase.owner === owner);
}

/** 断言总数，给页面底部做一句实话。 */
export const ASSERT_COUNT = CASES.reduce((sum, testCase) => sum + testCase.asserts.length, 0);

/* ============================================================
 * 八、四宫格：一个 kind 的四种输入
 * ------------------------------------------------------------
 * 页面上的四宫格与上面那 48 条契约用例**共用同一份派生**（`legalPayload` / `emptyPayload` /
 * `missingRequiredPayload` / `wrongTypePayload`），所以它不是第二份实现：改了派生规则，用例与
 * 四宫格一起变，不会出现「页面上是对的、断言里比对的是另一份」。
 *
 * `key` 与用例 id 的后缀一一对应（`component:<kind>/<key>`），页面据此把每一格和它的红绿点
 * 对上——这也是「看到这一格 = 看到这一条用例的输入」。
 * ============================================================ */

export interface GateVariantView {
  readonly key: 'legal' | 'empty' | 'missing-required' | 'wrong-type';
  /** 格子标题。 */
  readonly label: string;
  /** 这一格到底动了什么，写给人看。 */
  readonly note: string;
  /** 这一格的载荷，交给真实 `ContentBlock` 渲染。 */
  readonly block: ContentBlockView;
}

export function variantsOf(kind: string): readonly GateVariantView[] {
  const card = cardOf(kind);
  const legal = legalPayload(card);
  const missing = missingRequiredPayload(card, legal);
  const wrong = wrongTypePayload(card, legal);
  return [
    {
      key: 'legal',
      label: '合法载荷',
      note: '生成物里的例值组装出来的那一份（与卡片实验室的「默认」同源）',
      block: blockOf(card, legal),
    },
    {
      key: 'empty',
      label: '空载荷',
      note: '字符串→空串、数字→0、布尔→false、数组→[]：应当仍然成块',
      block: blockOf(card, emptyPayload(legal)),
    },
    {
      key: 'missing-required',
      label: '缺必填',
      note: `删掉 ${missing.where}：应当只是局部降级，不该整块退到兜底`,
      block: blockOf(card, missing.payload),
    },
    {
      key: 'wrong-type',
      label: '类型错',
      note: `${wrong.where} 换成字符串：应当整块退到原始数据兜底`,
      block: blockOf(card, wrong.payload),
    },
  ];
}
