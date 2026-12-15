/**
 * 会话正文缓存
 *
 * 职责：按会话 id 记住最近一帧，切换时先展示旧内容。
 * 边界：只存内存，不落盘，也不改 store。
 */
import type { ChatScalarsView, MessageBlock, TranscriptItemView } from '../types/protocol';

/** 一个会话的最近一帧 */
export interface TranscriptSnapshot {
  /** 宿主实例 id */
  instanceId: string;
  /** 帧版本号 */
  revision: number;
  /** 会话标量 */
  scalars: ChatScalarsView;
  /** 全部条目 */
  items: TranscriptItemView[];
  /** 屏幕上的流式正文 */
  displayedContent: MessageBlock[];
  /** 待显示的流式正文 */
  pacedTarget: MessageBlock[];
}

/** 最多记住的会话数 */
const MAX_ENTRIES = 24;

/** 会话 id 到最近一帧 */
const snapshots = new Map<string, TranscriptSnapshot>();

/** 读一个会话的缓存帧 */
export function readTranscript(sessionId: string): TranscriptSnapshot | null {
  const hit = snapshots.get(sessionId);
  if (hit === undefined) return null;
  snapshots.delete(sessionId);
  snapshots.set(sessionId, hit);
  return hit;
}

/** 写一个会话的缓存帧 */
export function writeTranscript(snapshot: TranscriptSnapshot): void {
  const { sessionId } = snapshot.scalars;
  if (sessionId === '') return;
  snapshots.delete(sessionId);
  snapshots.set(sessionId, snapshot);
  while (snapshots.size > MAX_ENTRIES) {
    const oldest = snapshots.keys().next().value;
    if (oldest === undefined) break;
    snapshots.delete(oldest);
  }
}

/** 清空全部缓存 */
export function clearTranscripts(): void {
  snapshots.clear();
}
