/** 终端实现：沿用 Pi 原生的写入预览与隐藏输入组件。 */
import { createLoginPrompt } from '../login/prompt.js';
import { confirmWrite } from '../mcp/tools/write/index.js';
import type { InteractionChannel } from './channel.js';

/** 本地 Pi 交互终端的通道：沿用原有预览组件与隐藏输入组件。 */
export function createTerminalChannel(): InteractionChannel {
  return {
    // 默认通道也用于print/RPC；这些入口即使单项免弹窗也不能取得写授权。
    canConfirm: ctx => ctx.mode === 'tui' && ctx.hasUI,
    confirm: (ctx, preview, signal, options) => confirmWrite(ctx, preview, signal, options),
    canLogin: ctx => ctx.mode === 'tui' && ctx.hasUI,
    login: (ctx, kind, signal) => createLoginPrompt(ctx)(kind, signal),
    notify: (ctx, message, type) => ctx.ui.notify(message, type),
  };
}
