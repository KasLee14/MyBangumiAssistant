/**
 * Skill 读取工具装配
 *
 * 职责：注册 Pi 原生 `read` 工具，但把可读文件收紧到应用策略目录。
 * 边界：目录判定与真实路径校验在 strategies/native-skills.ts。
 */
import { createSkillReadTool } from '../../../strategies/native-skills.js';
import type { RegistrableTool } from './registry.js';
import type { AgentScope } from '../scope.js';

export function buildSkillTools(_scope: AgentScope): RegistrableTool[] {
  return [createSkillReadTool(process.cwd())];
}
