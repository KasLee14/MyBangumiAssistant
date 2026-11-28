import type { BatchPreparation } from './batch-context.js';
import type { PreparedBaseline } from './prepared.js';

/**
 * 写入授权信封
 *
 * 职责：一次写入请求的宿主动词——绑定账户、目标对象基线状态、已核对快照与批次快照。
 * 边界：只由宿主授权链路构造并经 MCP `_meta` 传递；模型工具参数里没有这个字段，也没有任何工具能回写它。
 */
export interface McpWriteGuard {
  accountId: number;
  subjectId?: number;
  expectedStatus?: number;
  prepared?: PreparedBaseline;
  batchPreparation?: BatchPreparation;
}
