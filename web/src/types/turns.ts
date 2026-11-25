/**
 * 轮次类型
 *
 * 职责：定义轮次分组与过程项联合类型。
 * 边界：不做分组，分组在 turns 工具。
 */
import type {
  ReasoningItemView, ToolItemView, TranscriptItemView, TurnItemView,
} from './protocol';

/** 带纯文本的条目 */
type TextItem = Extract<TranscriptItemView, { kind: 'user' | 'notice' | 'error' }>;

/** 过程项：思考行与工具行 */
export type ProcessItem = ReasoningItemView | ToolItemView;

/** 一个用户回合 */
export interface TurnGroup {
  /** 轮次 key */
  id: number;
  /** 轮次序号 */
  turn: number;
  /** 宿主下发的轮次条目 */
  meta: TurnItemView | null;
  /** 用户消息 */
  user: TextItem | null;
  /** 过程项列表 */
  process: ProcessItem[];
  /** 轮次主体条目 */
  body: TranscriptItemView[];
}
