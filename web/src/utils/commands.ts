/**
 * 命令表与合并
 *
 * 职责：维护本地命令表，合并宿主下发的命令。
 * 边界：不执行命令，执行在操作层。
 */
import type { CommandHint } from '../types/commands';
import type { CommandOptionView } from '../types/protocol';

/** 只有前端能执行的斜杠命令 */
export const LOCAL_COMMANDS: CommandHint[] = [
  { value: '/help', label: '/help', hint: '查看可用命令', action: 'help' },
  { value: '/new', label: '/new', hint: '新建会话', action: 'new' },
  { value: '/model', label: '/model', hint: '打开设置里的模型与密钥', action: 'model' },
  { value: '/sessions', label: '/sessions', hint: '选择历史会话', action: 'sessions' },
  { value: '/details', label: '/details', hint: '展开或收起工具活动', action: 'details' },
  { value: '/exit', label: '/exit', hint: '关闭 Web 终端标签页', action: 'exit' },
];

/** 后端命令转斜杠写法 */
function backendCommand(command: CommandOptionView): CommandHint {
  const value = `/${command.name.replace(/^\/+/, '')}`;
  return { value, label: value, hint: command.description || command.source };
}

/** 合并本地与后端命令，同名以本地为准 */
export function mergeCommands(commands: readonly CommandOptionView[]): CommandHint[] {
  const local = new Set(LOCAL_COMMANDS.map(command => command.value));
  const merged = [...LOCAL_COMMANDS];
  for (const command of commands) {
    const hint = backendCommand(command);
    if (!local.has(hint.value) && !merged.some(entry => entry.value === hint.value)) merged.push(hint);
  }
  return merged;
}

/** 按输入前缀过滤候选 */
export function matchCommands(text: string, commands: readonly CommandHint[]): CommandHint[] {
  if (!/^\/[^\s]*$/.test(text)) return [];
  return commands.filter(command => command.value.startsWith(text));
}

/** 输入 /help 时的提示文本 */
export function helpText(commands: readonly CommandHint[]): string {
  const listed = commands.map(command => `${command.value}（${command.hint}）`).join('；');
  return `可用命令：${listed}。其它以 / 开头的输入会把原文交给宿主执行。`;
}
