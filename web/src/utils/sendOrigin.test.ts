/**
 * 发送起点断言
 *
 * 职责：断言起点只被同一序号取走一次，且按会话与正文匹配。
 * 边界：只测内存状态，不碰 DOM。
 */
import { beforeEach, describe, expect, it } from 'vitest';

import { dropSendOrigin, peekSendOrigin, rememberSendOrigin, takeSendOrigin } from './sendOrigin';

/** 记一个起点 */
function remember(text: string): number {
  return rememberSendOrigin({ sessionId: 's1', text, x: 10, y: 20, clicked: false });
}

beforeEach(() => dropSendOrigin());

describe('sendOrigin', () => {
  it('按会话与正文取到本次起点', () => {
    const id = remember('你好');
    expect(peekSendOrigin('s1', '你好')?.id).toBe(id);
    expect(peekSendOrigin('s1', '别的')).toBeNull();
    expect(peekSendOrigin('s2', '你好')).toBeNull();
  });

  it('同一序号只取一次', () => {
    const id = remember('你好');
    expect(takeSendOrigin(id)?.text).toBe('你好');
    expect(takeSendOrigin(id)).toBeNull();
  });

  it('序号不符时不动待用起点', () => {
    const id = remember('你好');
    expect(takeSendOrigin(id + 1)).toBeNull();
    expect(takeSendOrigin(id)?.id).toBe(id);
  });

  it('失败时按序号丢弃起点', () => {
    const id = remember('你好');
    dropSendOrigin(id);
    expect(peekSendOrigin('s1', '你好')).toBeNull();
  });

  it('连续发送各自得到新序号', () => {
    const first = remember('你好');
    const second = remember('再见');
    expect(second).toBeGreaterThan(first);
    expect(peekSendOrigin('s1', '再见')?.id).toBe(second);
  });
});
