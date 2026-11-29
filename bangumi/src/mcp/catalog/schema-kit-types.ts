/**
 * 工具定义形状
 *
 * 职责：固定 MCP 工具的身份、输入 schema、读写属性与模型可见 schema 的字段形状。
 * 边界：纯类型，不含逻辑；任何登记或派生代码都从这里取类型。
 */

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  modelOutputSchema?: Record<string, unknown>;
  modelInputSchema?: Record<string, unknown>;
  access: 'public' | 'account';
  effect: 'read' | 'write';
}
