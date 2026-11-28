/**
 * 交互通道出口
 *
 * 职责：给出「谁能回答确认与登录」的契约，以及终端侧实现。
 * 边界：Web 侧实现留在 web/session.ts——它与 WebSession 状态机是一体的，搬出来会成环。
 */
export * from './channel.js';
export * from './terminal.js';
