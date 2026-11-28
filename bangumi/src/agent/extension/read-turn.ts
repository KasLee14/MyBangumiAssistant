/**
 * 读取轮次状态
 *
 * 职责：维护「当前读取轮次」的 ID、本轮可见资源引用与本轮查询输入状态。
 * 边界：只持有与清空状态；失效展示缓存、通知 MCP 结束读上下文属于装配层副作用，
 * 由 scope 按固定顺序调用，避免这里反向依赖展示与连接。
 */
import { CollectionQueryInputState } from '../../mcp/read/collection-query-input.js';

export interface ReadTurn {
  /** 本轮查询输入校验状态：读写同一轮次内的对象引用 */
  readonly queries: CollectionQueryInputState;
  /** 本轮已登记的缓存资源引用；展示与资源解析共用这一份 */
  readonly refs: Set<string>;
  /** 当前读取轮次 ID；没有进行中的读取时为 undefined */
  id(): string | undefined;
  /** 开始一轮读取：只在真实用户输入时调用，扩展输入沿用当前轮次。 */
  begin(requestId: string): void;
  /** 结束当前轮次并返回它的 ID；没有轮次时返回 undefined。 */
  end(): string | undefined;
}

export function createReadTurn(): ReadTurn {
  let activeId: string | undefined;
  const refs = new Set<string>();
  const queries = new CollectionQueryInputState();
  return {
    queries,
    refs,
    id: () => activeId,
    begin(requestId) {
      activeId = requestId;
    },
    end() {
      const ending = activeId;
      refs.clear();
      queries.clear();
      activeId = undefined;
      return ending;
    },
  };
}
