/**
 * 轮次收尾判定断言
 *
 * 职责：断言停止、部分、空结果与错误的判定与文案。
 * 边界：只构造轮次数据，不渲染组件。
 */
import { describe, expect, it } from 'vitest';

import type { ToolItemView, TurnItemView } from '../types/protocol';
import type { TurnGroup } from '../types/turns';
import { turnOutcome } from './turnOutcome';

/** 造一条轮次边界 */
function metaOf(overrides: Partial<TurnItemView> = {}): TurnItemView {
  return {
    id: 1,
    version: 1,
    kind: 'turn',
    turn: 1,
    startedAt: 1000,
    endedAt: 5200,
    status: 'completed',
    messageCount: 1,
    toolCallCount: 1,
    ...overrides
  };
}

/** 造一条工具 */
function toolOf(overrides: Partial<ToolItemView> = {}): ToolItemView {
  return {
    id: 2,
    version: 1,
    kind: 'tool',
    turn: 1,
    step: 1,
    callId: 'call-1',
    name: 'search_subjects',
    title: '作品搜索',
    family: 'search',
    summary: '日常',
    state: 'ok',
    access: 'read',
    startedAt: 1000,
    endedAt: 2000,
    durationMs: 1000,
    ...overrides
  };
}

/** 造一轮 */
function turnOf(overrides: Partial<TurnGroup> = {}): TurnGroup {
  return { id: 1, turn: 1, meta: metaOf(), user: null, process: [], body: [], ...overrides };
}

describe('turnOutcome', () => {
  it('主动停止：给出中性说明与重新提问', () => {
    const outcome = turnOutcome(turnOf({ meta: metaOf({ status: 'aborted' }) }));
    expect(outcome.kind).toBe('aborted');
    expect(outcome.message).toContain('已停止');
    expect(outcome.retryLabel).toBe('重新提问');
  });

  it('部分工具结果：点名未完整返回的工具', () => {
    const outcome = turnOutcome(turnOf({ process: [toolOf({ state: 'partial' })] }));
    expect(outcome.kind).toBe('partial');
    expect(outcome.message).toContain('作品搜索');
    expect(outcome.retryLabel).toBe('重新查询');
  });

  it('零结果且没有展示标记：提示修改条件', () => {
    const outcome = turnOutcome(
      turnOf({
        process: [
          toolOf({
            result: {
              blocks: [],
              isError: false,
              data: {
                data: [],
                page: {
                  total: 0,
                  limit: 20,
                  offset: 0,
                  returnedCount: 0,
                  nextOffset: null,
                  hasMore: false,
                  complete: true
                }
              }
            }
          })
        ]
      })
    );
    expect(outcome.kind).toBe('empty');
    expect(outcome.editOnly).toBe(true);
  });

  it('零结果但正文有展示标记：不算空结果', () => {
    const outcome = turnOutcome(
      turnOf({
        process: [
          toolOf({
            result: {
              blocks: [],
              isError: false,
              data: { data: [], page: { returnedCount: 0 } }
            }
          })
        ],
        body: [
          {
            id: 3,
            version: 1,
            kind: 'assistant',
            turn: 1,
            step: 2,
            content: [{ type: 'text', text: '结果如下 [[show:subject-search|keyword=日常]]' }]
          }
        ]
      })
    );
    expect(outcome.kind).toBe('completed');
  });

  it('错误条目：正文只留一条说明', () => {
    const outcome = turnOutcome(
      turnOf({
        meta: metaOf({ status: 'error' }),
        body: [{ id: 4, version: 1, kind: 'error', text: '查询超时，暂时无法获取条目信息。' }]
      })
    );
    expect(outcome.kind).toBe('error');
    expect(outcome.message).toBe('查询超时，暂时无法获取条目信息。');
    expect(outcome.retryLabel).toBe('重试');
  });
});
