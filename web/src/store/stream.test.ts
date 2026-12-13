/**
 * 会话流帧断言
 *
 * 职责：断言一次性回答走逐字输出，且尾帧不冲掉进度。
 * 边界：只测 reducer，不连事件流。
 */
import { describe, expect, it } from 'vitest';

import type { ChatScalarsView, MessageBlock, TranscriptItemView } from '../types/protocol';
import { INITIAL_STREAM_STATE, streamReducer, type StreamState } from './reducers/stream';

/** 一帧的标量 */
function scalars(overrides: Partial<ChatScalarsView> = {}): ChatScalarsView {
  return {
    ready: true,
    busy: false,
    cancelling: false,
    startedAt: 0,
    status: '',
    modelLabel: 'test/model',
    sessionId: 's1',
    sessionName: '测试',
    thinking: { current: '', currentLabel: '', available: [], supported: false },
    tokenUsage: null,
    contextUsage: null,
    liveContent: [],
    liveThinking: '',
    ...overrides
  };
}

/** 一条助手消息 */
function assistant(text: string): TranscriptItemView {
  return {
    id: 3,
    version: 1,
    kind: 'assistant',
    turn: 1,
    step: 1,
    content: [{ type: 'text', text }]
  };
}

/** 处于逐字输出的状态 */
function pacing(answer: string): StreamState {
  const started = streamReducer(INITIAL_STREAM_STATE, {
    type: 'stream/frame',
    frame: {
      type: 'state',
      instanceId: 'i',
      revision: 1,
      full: true,
      items: [],
      state: scalars()
    }
  });
  return streamReducer(started, {
    type: 'stream/frame',
    frame: {
      type: 'state',
      instanceId: 'i',
      revision: 2,
      full: false,
      items: [assistant(answer)],
      state: scalars()
    }
  });
}

/** 取首块文本 */
function shown(blocks: MessageBlock[]): string {
  const first = blocks[0];
  return first?.type === 'text' ? first.text : '';
}

describe('streamReducer', () => {
  it('提问与流式首段同帧时从空白逐字推进', () => {
    const state = pacing('旧回答');
    const live: MessageBlock[] = [{ type: 'text', text: '新回答' }];
    const next = streamReducer(state, {
      type: 'stream/frame',
      frame: {
        type: 'state',
        instanceId: 'i',
        revision: 3,
        full: false,
        items: [{ id: 4, version: 1, kind: 'user', text: '新问题' }],
        state: scalars({ busy: true, liveContent: live })
      }
    });
    expect(next.displayedContent).toEqual([]);
    expect(next.pacedTarget).toEqual(live);
  });

  it('重复提问只由新消息确认，下一轮不继承尾帧', () => {
    const user = { id: 1, version: 1, kind: 'user' as const, text: '再试一次' };
    const state = pacing('上一轮');
    const pending = {
      ...state,
      items: [user, ...state.items],
      pendingEcho: { text: user.text, sessionId: 's1', sendId: 1 }
    };
    const frame = {
      type: 'state' as const,
      instanceId: 'i',
      revision: 3,
      full: false,
      items: [],
      state: scalars()
    };
    const waiting = streamReducer(pending, { type: 'stream/frame', frame });
    expect(waiting.pendingEcho).toEqual(pending.pendingEcho);
    const next = streamReducer(waiting, {
      type: 'stream/frame',
      frame: { ...frame, revision: 4, items: [{ ...user, id: 4 }] }
    });
    expect(next.pendingEcho).toBeNull();
    expect(next.displayedContent).toEqual([]);
    expect(next.pacedTarget).toEqual([]);
  });

  it('最后一帧补齐流式正文缺少的结尾', () => {
    const live: MessageBlock[] = [{ type: 'text', text: '开头' }];
    const state = { ...pacing('开头'), items: [], liveContent: live };
    const next = streamReducer(state, {
      type: 'stream/frame',
      frame: {
        type: 'state',
        instanceId: 'i',
        revision: 3,
        full: false,
        items: [assistant('开头和结尾')],
        state: scalars()
      }
    });
    expect(shown(next.pacedTarget)).toBe('开头和结尾');
  });

  it('一次性到达的回答先留空，交给逐字推进', () => {
    const state = pacing('你好世界');
    expect(shown(state.pacedTarget)).toBe('你好世界');
    expect(shown(state.displayedContent)).toBe('');
  });

  it('完成后的增量帧不冲掉逐字进度', () => {
    const state = pacing('你好世界');
    const next = streamReducer(state, {
      type: 'stream/delta',
      frame: {
        type: 'stream',
        instanceId: 'i',
        revision: 3,
        delta: { text: null, thinking: '', scalars: scalars() }
      }
    });
    expect(shown(next.pacedTarget)).toBe('你好世界');
  });

  it('全量帧不打断逐字进度', () => {
    const state = pacing('你好世界');
    const reloaded = streamReducer(state, {
      type: 'stream/frame',
      frame: {
        type: 'state',
        instanceId: 'i',
        revision: 3,
        full: true,
        items: [assistant('你好世界')],
        state: scalars()
      }
    });
    expect(shown(reloaded.displayedContent)).toBe('');
    expect(shown(reloaded.pacedTarget)).toBe('你好世界');
  });

  it('回显落到正式条目时记下发送序号与条目 id', () => {
    const user = { id: 4, version: 1, kind: 'user' as const, text: '新问题' };
    const base = pacing('上一轮');
    const pending = { ...base, pendingEcho: { text: user.text, sessionId: 's1', sendId: 9 } };
    const settled = streamReducer(pending, {
      type: 'stream/frame',
      frame: {
        type: 'state',
        instanceId: 'i',
        revision: 3,
        full: false,
        items: [user],
        state: scalars({ busy: true })
      }
    });
    expect(settled.pendingEcho).toBeNull();
    expect(settled.settledEcho).toEqual({ sendId: 9, itemId: 4 });
    const later = streamReducer(settled, {
      type: 'stream/frame',
      frame: {
        type: 'state',
        instanceId: 'i',
        revision: 4,
        full: false,
        items: [],
        state: scalars({ busy: true })
      }
    });
    expect(later.settledEcho).toEqual({ sendId: 9, itemId: 4 });
  });

  it('切到别的会话时丢掉回显对应关系', () => {
    const state = { ...pacing('上一轮'), settledEcho: { sendId: 9, itemId: 4 } };
    const next = streamReducer(state, {
      type: 'stream/frame',
      frame: {
        type: 'state',
        instanceId: 'i',
        revision: 3,
        full: true,
        items: [],
        state: scalars({ sessionId: 's2' })
      }
    });
    expect(next.settledEcho).toBeNull();
  });
});
