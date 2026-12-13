/**
 * 过程胶囊文案
 *
 * 职责：把执行中的工具与正文映射成一句阶段文案。
 * 边界：不读 store，不控制显隐与计时。
 */
import type { ToolItemView } from '../../../types/protocol';
import type { TurnOutcome } from '../../../utils/turnOutcome';

/** 工具名到进行中文案 */
const TOOL_STAGE: Readonly<Record<string, string>> = {
  search_subjects: '正在查询动画条目',
  search_characters: '正在查询角色',
  search_persons: '正在查询人物',
  search_releases: '正在查询资源',
  get_calendar: '正在获取放送日历',
  browse_subjects: '正在浏览作品',
  get_details: '正在读取条目详情',
  get_relations: '正在读取关联作品',
  get_subject_comments: '正在查询短评',
  get_user_collections: '正在获取用户收藏',
  get_subscriptions: '正在查询订阅',
  manage_subscription: '正在更新订阅'
};

/** 胶囊的状态语气 */
export type ActivityTone = '' | 'done' | 'error' | 'stopped';

/** 胶囊的一帧 */
export interface ActivityStage {
  /** 当前阶段文案 */
  label: string;
  /** 状态语气 */
  tone: ActivityTone;
  /** 是否可展开处理过程 */
  detail: boolean;
}

/** 文案入参 */
export interface ActivityInput {
  /** 本轮是否在途 */
  busy: boolean;
  /** 是否正在停止 */
  cancelling: boolean;
  /** 是否有已显示的流式正文 */
  streaming: boolean;
  /** 是否有流式思考 */
  thinking: boolean;
  /** 本轮的进程 */
  tools: readonly ToolItemView[];
  /** 收尾结论；在途时为 null */
  outcome: TurnOutcome | null;
}

/** 取正在执行的那一步的文案 */
function runningLabel(tools: readonly ToolItemView[]): string | null {
  for (let index = tools.length - 1; index >= 0; index -= 1) {
    const tool = tools[index];
    if (tool === undefined) continue;
    if (tool.state !== 'running' && tool.state !== 'waiting') continue;
    return TOOL_STAGE[tool.name] ?? `正在${tool.title}`;
  }
  return null;
}

/** 秒数文案 */
function seconds(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1)} 秒`;
}

/** 推导胶囊当前帧 */
export function activityOf(input: ActivityInput): ActivityStage {
  const detail = input.tools.length > 0;
  if (input.outcome !== null && !input.busy) {
    const { kind, elapsedMs } = input.outcome;
    if (kind === 'completed') {
      return { label: `已完成 · ${seconds(elapsedMs)}`, tone: 'done', detail };
    }
    if (kind === 'aborted') return { label: '已停止', tone: 'stopped', detail };
    if (kind === 'partial') return { label: '部分结果已返回', tone: 'error', detail };
    return { label: '', tone: 'error', detail };
  }
  if (input.cancelling) return { label: '正在停止', tone: '', detail };
  const active = runningLabel(input.tools);
  if (active !== null) return { label: active, tone: '', detail };
  if (input.streaming) return { label: '正在生成回答', tone: '', detail };
  if (input.thinking) return { label: '正在思考', tone: '', detail };
  if (input.tools.length > 0) return { label: '正在整理结果', tone: '', detail };
  return { label: '正在理解问题', tone: '', detail };
}
