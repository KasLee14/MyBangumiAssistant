/**
 * agent 域入口
 *
 * 位置：宿主其余目录只需认识的 agent 子域能力：扩展装配、工具投影与会话运行时。
 * 边界：只做再导出。域内结构：
 * - extension/：Pi 扩展（工具、事件、命令、提示词与工具契约披露）
 * - runtime/：运行时装配（提供方、服务、会话、传输）
 * - session/：会话标题等附加能力
 */
export {
  createBangumiExtension,
  toolBlueprint,
  type BangumiExtensionConfig,
  type ToolBlueprint,
} from './extension/index.js';
export {
  createBangumiRuntime,
  createPiTransport,
  type BangumiRuntimeOptions,
} from './runtime/index.js';
