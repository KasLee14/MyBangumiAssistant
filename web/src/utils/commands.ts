/**
 * 命令候选
 *
 * 职责：把宿主下发的命令转成前端候选，并按前缀过滤。
 * 边界：不含本地命令，执行在宿主。
 */
import type { CommandHint } from '../types/commands';
import type { CommandOptionView } from '../types/protocol';

/** 后端命令转斜杠写法 */
function backendCommand(command: CommandOptionView): CommandHint {
  const value = `/${command.name.replace(/^\/+/, '')}`;
  return { value, label: value, hint: command.description || command.source };
}

/** 合并宿主命令，同名只保留首次出现 */
export function mergeCommands(commands: readonly CommandOptionView[]): CommandHint[] {
  const merged: CommandHint[] = [];
  for (const command of commands) {
    const hint = backendCommand(command);
    if (!merged.some(entry => entry.value === hint.value)) merged.push(hint);
  }
  return merged;
}

/** 按输入前缀过滤候选 */
export function matchCommands(text: string, commands: readonly CommandHint[]): CommandHint[] {
  if (!/^\/[^\s]*$/.test(text)) return [];
  return commands.filter(command => command.value.startsWith(text));
}
