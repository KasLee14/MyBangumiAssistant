// 浏览器经 web/src/types/protocol.ts 只引用类型，不能换成 error/index.js（会拉入 Ajv）。
import type { SubscriptionDownloadConfig, SubscriptionDownloadRule } from './downloads.js';
import type { ErrorDiagnostic } from './error.js';
import type { ToolFamily } from './tool-family.js';
import type { ToolResultKind } from './tool-results.js';

export type { ToolFamily };

/**
 * Web 终端与宿主之间的共享协议。
 *
 * 只包含类型与纯数据定义，不依赖 node 内置模块或后端实现，因此既能被
 * `tsconfig.json` 编译进宿主侧，也能被 `web/tsconfig.json` 下的浏览器代码
 * 以 `import type` 引用。宿主把 Pi 的会话事件与消息显式映射成这里的视图
 * 类型：排版文案、状态名、脱敏与控制字符清理全部在宿主侧生成，浏览器只
 * 负责呈现。
 */

/**
 * 条目公共字段。
 *
 * `id` 在会话切换后仍继续递增；`version` 在条目被原地更新时递增（工具从
 * 进行中变为完成、确认卡从待确认变为已确认）。宿主按这两个字段决定增量帧
 * 里要重发哪些条目，浏览器按 `id` 替换而不是重复追加。
 */
export interface TranscriptItemBase {
  id: number;
  version: number;
}

/**
 * 工具结果：结构化结果复用消息内容块。
 *
 * 与助手正文共用 `MessageBlock`（文本块 + 11 种内容块）是本项目对齐 DSH 时的关键取舍：
 * Bangumi 工具的结果本身就是条目卡、表格与统计（`prepare_candidate_output` 的职责就是
 * 产出这类载荷），因此过程区与正文区走同一个渲染入口，不必另造一套卡片族。
 *
 * `text` 只兜住无法结构化的结果（原始 JSON、超长纯文本），由浏览器渲染成等宽引用块。
 */
export interface ToolResultView {
  blocks: MessageBlock[];
  text?: string;
  isError: boolean;
  /** 失败文案；宿主已脱敏。 */
  errorText?: string;
  /** 宿主按阈值裁剪过（浏览器据此显示「已截断」提示）。 */
  truncated?: boolean;
  /**
   * 工具结构化结果（`ToolResultOf` 本体）；宿主不解释、不裁剪，由前端按 `toolName + data.kind`
   * 路由到视图；`text` 仍是降级通道。
   */
  data?: unknown;
}

/** 工具调用的六态；语义沿用改造前的活动条目，只把承载从字符串换成了结构。 */
export type ToolState = 'running' | 'waiting' | 'ok' | 'partial' | 'unknown' | 'error';

/**
 * 工具族：由工具面按工具名声明的粗分类。
 *
 * 它只服务呈现（浏览器据此选图标，并给过程组的活动分类），不参与任何业务判定；
 * 词汇定义在 utils/contract，与工具面同源，因此浏览器不必再维护一张工具名表。
 */

/** 工具调用条目：一次工具调用的开始、进行与结束。 */
export interface ToolItemView extends TranscriptItemBase {
  kind: 'tool';
  /** 轮次与步序号，由宿主下发（前端不再推导）。 */
  turn: number;
  step: number;
  /** 稳定标识：与结果配对、作为原地更新与子调用挂载的键。 */
  callId: string;
  /** 原始工具名，例如 `search_subjects`。 */
  name: string;
  /** 中文标题，宿主生成（浏览器不做映射）。 */
  title: string;
  /** 工具族，决定图标与过程组的活动分类。 */
  family: ToolFamily;
  /** 参数摘要，宿主生成并按阈值截断、压平空白。 */
  summary: string;
  /** 参数原文（pretty JSON，展开体用）；超过阈值时省略，由 `summary` 兜住。 */
  argsText?: string;
  state: ToolState;
  /** 读/写：决定图标族与是否与写入确认联动。 */
  access: 'read' | 'write';
  startedAt: number;
  /** 0 表示尚未结束。 */
  endedAt: number;
  /** 0 表示耗时未知（未结束，或历史缺时间戳）。 */
  durationMs: number;
  result?: ToolResultView;
  /** 子调用（程序化调用）；嵌套展示用缩进与左侧细线。 */
  subCalls?: ToolItemView[];
  /** 批次的中文计数与缺口在成功时也展示；普通工具仍沿用折叠详情。 */
  showDetail?: boolean;
}

/** 思考条目：一段思考的开始与结束。 */
export interface ReasoningItemView extends TranscriptItemBase {
  kind: 'reasoning';
  /** 宿主诊断与模型原始思考分开记录，兼容历史未标注思考。 */
  source?: 'model' | 'host';
  label?: string;
  turn: number;
  step: number;
  text: string;
  /** 流式期该条仍在增长；落定后为 `done`。 */
  state: 'running' | 'done';
  startedAt: number;
  /** 0 表示尚未结束。 */
  endedAt: number;
}

/** 每轮（一个用户回合内的全部 step）的用量合计。 */
export interface TurnUsageView {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  /** 推理 token；提供方未报告时省略。 */
  reasoning?: number;
  total: number;
  cost: number;
  /** 官方 DeepSeek 模型按请求时间估算人民币，混合或未知费率时省略。 */
  estimatedCny?: number;
  modelRequests?: number;
  toolCalls?: number;
}

/** 每一步的时序：用于首 token 延迟（TTFT）与解码耗时。 */
export interface AssistantTimingView {
  stepStartTime: number;
  firstTokenTime: number;
  completedTime: number;
}

/**
 * 单个工具在一轮里的用量：次数与累计耗时。
 *
 * 聚合口径与过程区分组一致——同名工具合并，不区分参数；要看单次耗时去过程区展开。
 */
export interface ToolMetricView {
  name: string;
  count: number;
  ms: number;
}

/**
 * 一轮的分段指标：思考 / 工具 / 模型三段**互斥**墙钟，相加等于总时长。
 *
 * 三段由区间并集算出（见宿主 `utils/web/metrics.ts`）：思考与工具的时间段可能重叠
 * （子调用、重试、中断），直接求和会得到大于总时长的假数，因此先合并再计时。
 *
 * `modelMs` 是余量，包含模型生成、排队、写入确认等待与宿主处理，不单列——它没有
 * 独立的时间戳来源，拆开只能是估算。
 */
export interface TurnMetricsView {
  totalMs: number;
  /** 思考区间并集。 */
  thinkingMs: number;
  /** 工具执行区间并集。 */
  toolMs: number;
  /** 余量：模型生成与等待。 */
  modelMs: number;
  /** 本轮助手消息步数。 */
  steps: number;
  /** 本轮工具调用次数。 */
  toolCalls: number;
  /** 各步首 token 延迟的均值；历史缺时间戳时为 null。 */
  firstTokenMs: number | null;
  /** 耗时最长的工具；没有工具调用时为 null。 */
  slowestTool: ToolMetricView | null;
  /** 按工具名聚合的用量，按耗时降序。 */
  tools: ToolMetricView[];
  /**
   * 时间戳是否完整。历史消息缺少逐条时间、或三段之和超出总时长时置 false，
   * 浏览器据此显示「—」而不是把 0 当成「很快」。
   */
  known: boolean;
}

/**
 * 轮次条目：轮次边界与元数据。
 *
 * 它是**边界标记**，本身不承载过程或正文——前端按它切分轮次，并从它取耗时与计数。
 * `status` 的 `open` 表示这一轮还在进行；`endedAt` 为 0 时同理。
 */
export interface TurnItemView extends TranscriptItemBase {
  kind: 'turn';
  turn: number;
  startedAt: number;
  /** 0 表示进行中。 */
  endedAt: number;
  status: 'open' | 'completed' | 'aborted' | 'error';
  /** 该轮内的 assistant 消息数（step 数）。 */
  messageCount: number;
  toolCallCount: number;
  usage?: TurnUsageView;
  /** 该轮完成后的分段指标；进行中的轮次没有。 */
  metrics?: TurnMetricsView;
  /** 本轮回答后可继续追问的候选，0–3 条；空或缺省表示没有推荐。 */
  suggestions?: readonly string[];
}

/* ============================================================
 * 消息内容块：助手消息的内部结构
 * ------------------------------------------------------------
 * 助手消息的 `content` 是一个**有序块数组**：文本块按数组顺序流式增长。
 * 11 种展示卡片已经退场，工具结果改由前端按 `toolName + data.kind` 渲染视图；
 * 历史会话里的卡片块在浏览器侧跳过，不占位也不报错。
 *
 * 两个关键约定（由下发方遵守，宿主只做投影）：
 * 1. 块只出现在 `message_update.assistantMessageEvent.partial.content` 与
 *    `message_end.message.content` 里；
 * 2. 数组顺序即渲染顺序。
 *
 * 为什么块用 `type` 而不是条目的 `kind`：文本块的形状与 Pi 的 `TextContent` 一致
 * （`{ type: 'text', text }`），上游可以直接透传快照，不需要为显示层做一次改名。
 * ============================================================ */

/** 文本块：与 Pi 的 `TextContent` 同形。 */
export interface TextBlock {
  type: 'text';
  text: string;
}

/** 助手消息内容块的联合：只剩文本块。 */
export type MessageBlock = TextBlock;

export type TranscriptItemView =
  | (TranscriptItemBase & { kind: 'header'; text: string })
  | (TranscriptItemBase & { kind: 'user' | 'notice'; text: string })
  | (TranscriptItemBase & { kind: 'error'; text: string; diagnostic?: ErrorDiagnostic })
  // 助手消息：内容块数组（见上方「消息内容块」）。扩展注入的结构化内容也投影成
  // 这一形态（单块），`origin` 只用于排查与将来的样式区分，不参与渲染分支。
  // `turn` / `step` 由宿主下发：前端据此把这一条归入某一轮的正文，不再按条目顺序猜。
  | (TranscriptItemBase & {
      kind: 'assistant';
      content: MessageBlock[];
      origin?: 'extension';
      turn: number;
      step: number;
      usage?: TurnUsageView;
      timing?: AssistantTimingView;
    })
  | ReasoningItemView
  | ToolItemView
  | TurnItemView;

/** Pi 的思考强度名称；`off` 表示关闭思考。 */
export type ThinkingLevelName = 'off' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';

/** 一个可选的思考强度：原始级别名与中文展示名都由宿主给出，浏览器不做映射。 */
export interface ThinkingLevelOptionView {
  level: ThinkingLevelName;
  /** 中文展示名，例如「高」；原始级别名用于与 Pi 文档对齐。 */
  label: string;
}

/**
 * 思考强度：当前值、当前模型支持的级别与是否支持思考。
 *
 * 可用级别来自 Pi 的 `getAvailableThinkingLevels()`，随模型能力变化（例如
 * `deepseek/deepseek-flash` 只支持 off/low/high/max）；未选择模型时三者都是空值，
 * 浏览器据此把入口置灰。
 */
export interface ThinkingView {
  /** 当前生效级别；未选择模型时为空字符串。 */
  current: ThinkingLevelName | '';
  /** 当前生效级别的中文展示名；未选择模型时为空字符串。 */
  currentLabel: string;
  /** 当前模型支持的级别，按 Pi 的顺序排列；未选择模型时为空数组。 */
  available: ThinkingLevelOptionView[];
  /** 当前模型是否支持思考（Pi 的 `model.reasoning`）。 */
  supported: boolean;
}

/**
 * 本会话累计消耗。
 *
 * 这是**计费口径**的累计值：包含已经被压缩掉的历史，也包含全部工具轮次，因此
 * 它大于当前上下文里的 token 数。`total` 是四项之和，由宿主算好，浏览器不做
 * 任何估算；`cost` 按 Pi 的价目表计算，模型未配置价格时为 0。
 *
 * 界面主数字用的是「已计费输入 ＋ 输出」：`input + cacheRead + cacheWrite` 才是
 * 完整的提示词量，缓存命中与缓存写入同属计费输入。
 */
export interface TokenUsageView {
  /** 未命中缓存的输入 token。 */
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  /** 四项之和。 */
  total: number;
  cost: number;
  /** 官方 DeepSeek 模型按请求时间估算人民币，混合或未知费率时省略。 */
  estimatedCny?: number;
  modelRequests?: number;
  toolCalls?: number;
  /**
   * 会话累计缓存命中率（百分比数值，例如 67.4）；提示词总量为 0 时为 null，
   * 浏览器据此不显示这一段。口径与 Pi 自己的终端底栏一致：
   * `cacheRead / (input + cacheRead + cacheWrite)`。
   */
  cacheHitPercent: number | null;
}

/**
 * 当前上下文占用。
 *
 * `tokens` 是**当前上下文**的估算量，与会话累计消耗是两个不同的数：压缩之后它
 * 会变小，而累计消耗只会增长。Pi 在压缩后到下一次模型响应之前无法给出这个值，
 * 此时整个字段为 null（宿主已过滤 `percent` 也为 null 的情况）。
 */
export interface ContextUsageView {
  tokens: number;
  contextWindow: number;
  /** 占窗口的百分比数值（例如 13.2），由 Pi 计算。 */
  percent: number;
}

/** 除会话条目之外的会话状态；流式更新时它随每一帧发送。 */
export interface ChatScalarsView {
  /** 宿主已完成初始化，可以接受输入。 */
  ready: boolean;
  busy: boolean;
  cancelling: boolean;
  /** 本轮开始时间（毫秒时间戳），未运行时为 0。 */
  startedAt: number;
  status: string;
  /** `provider/model`；未选择模型时为空字符串。 */
  modelLabel: string;
  sessionId: string;
  sessionName: string;
  /** 思考强度：当前值、当前模型支持的级别与是否支持思考。 */
  thinking: ThinkingView;
  /**
   * 本会话累计 token 消耗；尚未产生任何消耗时为 null，浏览器据此不显示这一项。
   * 数字在每次 agent 轮次结束时刷新，流式过程中保持上一轮的值。
   */
  tokenUsage: TokenUsageView | null;
  /** 当前上下文占用；未选择模型或压缩后暂时未知时为 null。 */
  contextUsage: ContextUsageView | null;
  /** 正在流式输出的助手内容块与思考文本；思考不进块序列（见 Streaming 的折叠块）。 */
  liveContent: MessageBlock[];
  liveThinking: string;
}

export interface ChatStateView extends ChatScalarsView {
  items: TranscriptItemView[];
}

/** 可切换的模型；`current` 标记当前生效项。 */
export interface ModelOptionView {
  provider: string;
  model: string;
  label: string;
  current: boolean;
}

/** 历史会话；`name` 用于展示，`path` 用于恢复，`id` 保留会话身份。 */
export interface SessionOptionView {
  id: string;
  path: string;
  name: string;
  modified: string;
  messageCount: number;
  current: boolean;
  /** 尚未产生任何内容的草稿会话：还没有落盘文件，只作为“新对话”占位行。 */
  blank?: boolean;
  /** 活跃会话的后台状态；未载入的历史会话没有这些字段。 */
  busy?: boolean;
}

/** 斜杠命令提示：来自 Pi 已注册的扩展命令、提示模板与技能。 */
export interface CommandOptionView {
  name: string;
  description: string;
  source: string;
}

/** 可填入密钥的模型提供方，以及它当前的凭据来源。 */
export interface ProviderOptionView {
  id: string;
  /** 展示名；没有单独名称时与 `id` 相同。 */
  label: string;
  /**
   * 凭据来源：`runtime` 是本次运行在浏览器里填入的，`environment` 来自环境变量，
   * `stored` 来自本机凭据存储，`none` 表示尚未配置。
   */
  authSource: 'runtime' | 'environment' | 'stored' | 'none';
  /** 该提供方可用的模型数量。 */
  modelCount: number;
  /** 是否来自本机 models.json 的自定义提供方。 */
  custom: boolean;
  /** 是否是当前生效模型所属的提供方。 */
  current: boolean;
}

/** 可用模型；`current` 标记当前生效项。 */
export interface ModelsView {
  models: ModelOptionView[];
}

/** 可填入密钥的提供方与保存能力。 */
export interface ProvidersView {
  providers: ProviderOptionView[];
  /** 是否支持把密钥保存到本机（Pi 的 `auth.json`）。 */
  canPersistCredentials: boolean;
}

/**
 * 本人 Bangumi 账号。
 *
 * 只存公开的 username（主页 `/user/` 后那一段），不涉及登录、凭据或私有收藏；
 * 设置后模型在用户说「我」时就用它查询公开收藏。
 */
export interface ProfilePayload {
  /** Bangumi username；空串表示清除本机保存的账号。 */
  username: string;
}

/** 本人账号视图；`username` 为 null 表示还没配置。 */
export interface ProfileView {
  username: string | null;
}

/** 本人收藏里的一条动画。 */
export interface MyCollectionItem {
  /** Bangumi 条目 ID */
  subjectId: number;
  /** 原名 */
  name: string;
  /** 中文名；没有时为空串 */
  nameCn: string;
  /** 封面地址；没有时为 null */
  image: string | null;
  /** 首播年份；上游没给时为 null */
  year: number | null;
  /** 条目评分 */
  score: number | null;
  /** 收藏更新时间 */
  updatedAt: string | null;
  /** 个人短评 */
  comment: string | null;
}

/** 一种收藏状态的最近条目。 */
export interface MyCollectionLane {
  /** 该状态的总条数；上游没给时为 null */
  total: number | null;
  /** 最近更新的条目 */
  items: MyCollectionItem[];
}

/** 本人动画收藏视图。 */
export interface MyCollectionsView {
  /** 本机保存的账号；null 表示还没配置 */
  username: string | null;
  /** Bangumi 昵称；拉取失败或没有时回退为 null */
  nickname: string | null;
  /** 头像地址；拉取失败或没有时回退为 null */
  avatar: string | null;
  /** 在看 */
  doing: MyCollectionLane;
  /** 想看 */
  wish: MyCollectionLane;
  /** 拉取完成时间（毫秒时间戳） */
  fetchedAt: number;
}

/** 历史会话列表。 */
export interface SessionsView {
  sessions: SessionOptionView[];
}

/** 斜杠命令候选。 */
export interface CommandsView {
  commands: CommandOptionView[];
}

/** 一次模型目录刷新的结果；可用模型集按刷新前后对比得出。 */
export interface CatalogRefreshView {
  /** 本次新增可用的模型数 */
  added: number;
  /** 本次不再可用的模型数 */
  removed: number;
  /** 刷新失败的提供方；空数组表示全部成功 */
  failed: string[];
  /** 是否因超时被中止；为 true 时前后对比可能不完整 */
  timedOut: boolean;
}

/** 添加自定义提供方：只需地址、模型清单与密钥，提供方 id 由宿主从主机名派生。 */
export interface CustomProviderPayload {
  /** 已有自定义提供方 id；缺省表示新增 */
  id?: string;
  /** OpenAI 兼容端点，通常以 `/v1` 结尾 */
  baseUrl: string;
  /** 该端点可用的模型名，至少一个 */
  models: string[];
  /** API Key；只进凭据存储，不写入 models.json */
  key: string;
  /** 是否写进本机 Pi 凭据存储；缺省只用于本次运行 */
  persist?: boolean;
}

/** 自定义提供方的添加结果；模型清单随后由目录接口下发。 */
export interface CustomProviderView {
  provider: string;
  modelCount: number;
}

/** 订阅里的一条可用资源，字段来自 AniBT。 */
export interface SubscriptionRelease {
  /** 上游资源 ID，用于拼种子地址 */
  releaseId: string;
  /** 发布标题 */
  title: string;
  /** 集数键；合集可能是 `01-12`，缺失为 null */
  episode: string | null;
  /** 标准化系列集数；无法识别为 null */
  episodeNumber: number | null;
  /** 字节数 */
  size: number | null;
  /** 磁力链接 */
  magnet: string | null;
  /** 字幕组名 */
  groupName: string | null;
  /** 分辨率，如 1080p */
  resolution: string | null;
  /** 字幕类型：EXTERNAL / INTERNAL / EMBEDDED / NONE */
  subtitle: string | null;
  /** 发布时间（毫秒时间戳） */
  publishedAt: number | null;
  /** 字幕语言，例如简中；仅查询结果附带 */
  language?: string | null;
  /** 容器格式，例如 MKV；仅查询结果附带 */
  format?: string | null;
  /** 是否命中本次查询的偏好条件；仅查询结果附带 */
  preferred?: boolean;
}

/** 订阅状态：正常、已收录但无发布、AniBT 未收录、上次刷新失败。 */
export type SubscriptionState = 'ok' | 'no_resources' | 'not_found' | 'failed';

/** 一个本地订阅。 */
export interface SubscriptionItem {
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 原名 */
  name: string;
  /** 中文名；没有时为空串 */
  nameCn: string;
  /** 封面地址；没有时为 null */
  image: string | null;
  /** 加入订阅的时间（毫秒时间戳） */
  addedAt: number;
  /** 上次成功检查的时间；从未检查为 null */
  lastCheckedAt: number | null;
  /** 最近一次检查的结果 */
  state: SubscriptionState;
  /** 自动下载配置；null 表示仅订阅资源 */
  download: SubscriptionDownloadConfig | null;
  /** 最近一次检查或自动下载的错误；没有为 null */
  lastError: string | null;
  /** 最近几条资源，按发布时间倒序 */
  releases: SubscriptionRelease[];
}

/** 订阅列表视图。 */
export interface SubscriptionsView {
  /** 本机保存的账号；null 表示还没配置 */
  username: string | null;
  items: SubscriptionItem[];
  /** 读取完成时间（毫秒时间戳） */
  fetchedAt: number;
}

/** 新增订阅的入参；名称与封面缺省时由宿主补。 */
export interface SubscriptionPayload {
  bgmId: number;
  name?: string;
  nameCn?: string;
  image?: string | null;
  /** 自动下载规则；缺省或 null 表示仅订阅资源 */
  download?: SubscriptionDownloadRule | null;
}

/** 删除订阅的入参。 */
export interface SubscriptionRemovePayload {
  bgmId: number;
}

/** 一次手动刷新的结果。 */
export interface SubscriptionRefreshView {
  items: SubscriptionItem[];
  /** 本次成功刷新的条数 */
  refreshed: number;
  /** 本次失败并保留旧快照的条数 */
  failed: number;
  /** 本次自动推送至 qBittorrent 的条数 */
  downloaded: number;
}

/* ============================================================
 * 工具目录：宿主注册事实的只读投影
 * ------------------------------------------------------------
 * 页面展示的工具名、说明、参数 JSON Schema 与注册配置都来自宿主注册表，
 * 浏览器只按这里下发的字段渲染，不维护第二份工具清单。
 * ============================================================ */

/** 工具参数 JSON Schema */
export type ToolParametersView = Record<string, unknown>;

/** 一个 API 入参 */
export interface ToolApiParamView {
  /** 参数名 */
  name: string;
  /** 类型摘要，例如 string / enum / integer */
  type: string;
  /** 是否必填 */
  required: boolean;
  /** 说明 */
  description: string;
}

/**
 * 一种请求类型：一个工具可能有多个端点或互斥模式，
 * 每个取值（target / mode / entity / kind）是一份独立的入参与出参。
 */
export interface ToolApiVariantView {
  /** 类型标识，例如 `target=subject` */
  key: string;
  /** 中文标题，例如「作品搜索」 */
  label: string;
  /** 请求方法 */
  method: 'GET' | 'POST';
  /** 上游路径，例如 `/v0/search/subjects` */
  path: string;
  /** 该请求类型产出的结果种类；回链与视图都由它取 */
  resultKind: ToolResultKind;
  /** query 参数名 */
  query: string[];
  /** body 字段名 */
  body: string[];
  /** 参数表 */
  params: ToolApiParamView[];
  /** 请求示例（含方法行） */
  requestExample: string;
  /** 响应示例（节选） */
  responseExample: string;
  /** 可回链的页面地址 */
  pageUrl?: string;
  /** 页面说明：能否准确定位、参数如何对应 */
  pageNote?: string;
  /** 该类型的注意事项 */
  note?: string;
}

/** 一个工具的 API 事实；只有查询工具有，展示工具没有 */
export interface ToolApiView {
  /** 上游域名，例如 `https://api.bgm.tv` */
  origin: string;
  /** 鉴权口径，例如「匿名公开」 */
  auth: string;
  /** 类型清单；单一端点的工具只有一个 */
  variants: ToolApiVariantView[];
}

/** 工具目录里的一个工具 */
export interface ToolCatalogEntryView {
  /** 工具名，模型调用时使用 */
  name: string;
  /** 中文标题，与过程区同源 */
  title: string;
  /** 工具族，决定过程区图标 */
  family: ToolFamily;
  /** 参数摘要字段，按优先级 */
  summaryKeys: string[];
  /** 模型可见的工具说明 */
  description: string;
  /** 完整参数 JSON Schema */
  parameters: ToolParametersView;
  /** 模型可见方式 */
  exposure: string;
  /** 注册后是否默认激活 */
  defaultActive: boolean;
  /** 执行模式 */
  executionMode: string;
  /** 读或写 */
  access: 'read' | 'write';
  /** API 事实；查询工具才有，展示工具省略 */
  api?: ToolApiView;
}

/** 工具目录里的一个工具组 */
export interface ToolCatalogGroupView {
  /** 工具组标识 */
  id: string;
  /** 工具组中文名 */
  title: string;
  /** 工具组一句话说明 */
  summary: string;
  /** 读或写 */
  effect: string;
  /** 组内工具，按注册顺序 */
  tools: ToolCatalogEntryView[];
}

/** 宿主工具目录 */
export interface ToolCatalogView {
  /** 模型实际收到的系统提示词正文 */
  systemPrompt: string;
  /** 全部工具组，按注册顺序 */
  groups: ToolCatalogGroupView[];
}

/** 一段常驻系统提示词 */
export interface SystemPromptSectionView {
  /** 渲染顺序，从 1 开始 */
  order: number;
  /** 标签名，同时是 XML 标签 */
  tag: string;
  /** 标签内正文 */
  text: string;
  /** 正文长度 */
  chars: number;
}

/** 一段工具契约 */
export interface ToolPromptSectionView {
  /** 归属工具 */
  tool: string;
  /** 标签名 */
  tag: string;
  /** 标签内正文 */
  text: string;
  /** 正文长度 */
  chars: number;
  /** 数据口径，按行 */
  readings: string[];
  /** 调用示例参数，JSON 字符串 */
  example: string;
}

/** 一条结果驱动的动态段 */
export interface PromptNoteView {
  /** 标签名 */
  tag: string;
  /** 触发工具 */
  tool: string;
  /** 人读条件 */
  condition: string;
  /** 条件命中时的示例正文 */
  sample: string;
}

/** 提示词目录：给提示词页的三类段 */
export interface PromptCatalogView {
  /** 常驻系统段，按渲染顺序 */
  system: SystemPromptSectionView[];
  /** 工具契约 */
  tool: ToolPromptSectionView[];
  /** 结果驱动的动态段 */
  notes: PromptNoteView[];
}

export interface ApiErrorView {
  code: string;
  message: string;
  diagnostic?: ErrorDiagnostic;
}

/**
 * 流式增量：正文与思考只带**追加**部分，其余标量仍全量下发。
 *
 * 存在的理由：`state` 帧每帧携带完整的 `liveContent` 与 `liveThinking`。流式期每约 16ms 一帧，
 * 每帧重发已经写过的全部文本，在长回答上是 O(n²) 的序列化与下发。
 *
 * **自愈设计**：任何无法用增量安全表达的情况都不发本帧，改发 `state` 全量帧——会话切换、
 * 历史重建、打断恢复重写回答、内容块结构变化、文本被改写都走那条路。浏览器因此**不做增量
 * 回退**：累加只发生在本帧上，`state` 帧永远整体覆盖。
 */
export interface StreamDeltaView {
  /** 正文追加：活动文本块在 `liveContent` 中的下标，以及本次追加的文本；null 表示正文没变。 */
  text: { index: number; delta: string } | null;
  /** 思考文本的追加部分；空串表示思考没变。 */
  thinking: string;
  /** `liveContent` 与 `liveThinking` 之外的标量，语义与 `state` 帧完全一致。 */
  scalars: Omit<ChatScalarsView, 'liveContent' | 'liveThinking'>;
}

/**
 * SSE 帧：`state` 增量携带条目，`full` 表示客户端应整体替换已有条目；`stream` 只带
 * 流式正文与思考的追加部分（见 `StreamDeltaView`），不携带条目。
 */
export type ServerEvent =
  | {
      type: 'state';
      instanceId: string;
      revision: number;
      full: boolean;
      items: TranscriptItemView[];
      state: ChatScalarsView;
    }
  | { type: 'stream'; instanceId: string; revision: number; delta: StreamDeltaView }
  | { type: 'sessions'; sessions: SessionOptionView[] }
  | { type: 'subscriptions'; items: SubscriptionItem[] }
  | { type: 'fatal'; message: string };

/** 客户端提交的命令载荷，全部是按需字段而非通用透传。 */
export interface SubmitPayload {
  input: string;
  /** 本轮结束后是否生成追问推荐；缺省视为 true，兼容旧客户端。 */
  suggest?: boolean;
}
/** 模型切换：提供方与模型 ID 都必须来自模型列表。 */
export interface ModelPayload {
  provider: string;
  model: string;
}
/** 思考强度切换；级别必须来自宿主下发的可用列表。 */
export interface ThinkingPayload {
  level: ThinkingLevelName;
}
/**
 * 模型密钥：`persist` 为 true 时写入本机 Pi 凭据存储（`auth.json`），重启后仍然生效；
 * 缺省或 false 时只注入本次运行的运行时凭据。两种方式都不进入会话条目与日志。
 */
export interface CredentialPayload {
  provider: string;
  key: string;
  persist?: boolean;
}
/** 保存模型密钥的结果；`switched` 非空表示宿主顺带切换了当前模型。 */
export interface CredentialSaveView {
  switched: string;
}
/** 清除某个提供方保存在本机的密钥；环境变量与 `models.json` 内联密钥不受影响。 */
export interface ClearCredentialPayload {
  provider: string;
}
/** 提供方详情；`key` 为空串表示本机没有可回填的 `api_key`。 */
export interface ProviderDetailView {
  key: string;
  baseUrl: string;
  models: string[];
}
/** 恢复指定会话；新建会话不需要请求体。 */
export interface ResumeSessionPayload {
  sessionId: string;
  path?: string;
}
/** 填表使用的公开作品类别，旧请求默认动画。 */
export type WorkMedium = 'anime' | 'manga';
export interface WorkSearch {
  keyword: string;
  page: number;
  medium?: WorkMedium;
}
/** 只传选片显示和导出所需的公开字段。 */
export interface NineWork {
  id: number;
  name: string;
  original: string;
  date: string;
  image: string;
}

export interface NinePage {
  items: NineWork[];
  total: number | null;
  hasMore: boolean;
  pageSize: number;
}
