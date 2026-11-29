/**
 * 会话附加能力入口
 *
 * 位置：与 Pi 会话生命周期相关、但不属于扩展装配的能力。
 * 边界：只做再导出；标题生成与会话命名在 title.ts。
 */
export {
  registerSessionTitles,
  sessionDisplayName,
  sessionTitleText,
} from './title.js';
export type {
  SessionTitleGenerator,
  SessionTitleRequest,
  NoticeType,
} from './title.js';
