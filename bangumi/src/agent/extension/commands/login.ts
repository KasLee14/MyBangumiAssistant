/**
 * Bangumi 账户命令
 *
 * 职责：注册 `/bangumi-login`、`/bangumi-login-status`、`/bangumi-logout` 三个命令。
 * 边界：登录流程本身在 login/；这里只做通道判定、账户队列串行与登录后的连接重建。
 *
 * 密码与验证码只走交互通道的隐藏输入，永不进入聊天或模型。
 */
import { login } from '../../../login/index.js';
import { safeError } from '../../../support/errors.js';
import type { AgentScope } from '../scope.js';

export function registerLoginCommands(scope: AgentScope): void {
  const { pi, channel, store, proxy, config } = scope;

  pi.registerCommand('bangumi-login', {
    description:
      'Bangumi独立邮箱、隐藏密码与浏览器验证码登录；参数manual使用本地辅助',
    handler: async (args, ctx) => {
      if (!channel.canLogin(ctx)) {
        channel.notify(
          ctx,
          '登录需要Pi交互终端或已连接的Web终端，密码不会进入聊天或模型。',
          'error',
        );
        return;
      }
      try {
        const performLogin = () =>
          login(store, {
            signal: ctx.signal ?? new AbortController().signal,
            proxy: proxy.current,
            requestTimeoutMs: config.timeoutMs,
            prompt: (kind, signal) => channel.login(ctx, kind, signal),
            manual: args.trim() === 'manual',
            notice: (message) => channel.notify(ctx, message, 'info'),
          });
        const user = config.accountQueue
          ? await config.accountQueue.run(performLogin, ctx.signal)
          : await performLogin();
        scope.clearReadTurn();
        await scope.reconnect?.();
        channel.notify(ctx, `Bangumi已登录：${user.username}（#${user.id}）`, 'info');
      } catch (error) {
        channel.notify(ctx, safeError(error).message, 'error');
      }
    },
  });

  pi.registerCommand('bangumi-login-status', {
    description: '仅查看本应用保存的Bangumi登录元数据',
    handler: async (_args, ctx) => {
      try {
        const saved = await store.load();
        channel.notify(
          ctx,
          saved
            ? `Bangumi账户：${saved.username}（#${saved.accountId}）；${saved.expiresAt > Date.now() ? '本地会话未过期' : '已过期，请重新登录'}，尚未在线核实。`
            : 'Bangumi未登录。',
          'info',
        );
      } catch (error) {
        channel.notify(ctx, safeError(error).message, 'error');
      }
    },
  });

  pi.registerCommand('bangumi-logout', {
    description: '仅清除本应用保存的Bangumi登录会话',
    handler: async (_args, ctx) => {
      if (config.accountQueue)
        await config.accountQueue.run(() => store.clear(), ctx.signal);
      else await store.clear();
      scope.clearReadTurn();
      await scope.reconnect?.();
      channel.notify(ctx, '已清除本应用Bangumi登录会话。', 'info');
    },
  });
}
