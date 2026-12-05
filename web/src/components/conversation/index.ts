/**
 * 会话展示入口
 *
 * 职责：向主页面交付会话容器、用户气泡与确认卡。
 * 边界：只导出公共面；轮次、过程与正文留在内部。
 */
export { ConfirmationCard } from './ConfirmationCard';
export { Stage } from './Stage';
export { UserBubble } from './MessageParts';
