/**
 * Web 终端出口
 *
 * 职责：交付服务端装配、会话管理与本地数据读写这些跨目录符号。
 * 边界：只转发；内部实现文件不构成外部依赖。
 */
export { startWebTerminal } from './server.js';
export { WebSessionManager } from './session-manager.js';
export { WebServices } from './services.js';
export { installToolCatalog } from './tool-view.js';
export { readProfile } from './profile.js';
export {
  addSubscription,
  readSubscriptions,
  refreshSubscriptions,
  removeSubscription
} from './subscriptions.js';
