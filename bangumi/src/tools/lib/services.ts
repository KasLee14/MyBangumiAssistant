/**
 * 业务服务取用
 *
 * 职责：本地业务工具统一校验并取出与 Web 共用的服务。
 * 边界：只做存在性校验，不构造或缓存服务。
 */
import type { ToolDeps, ToolServices } from '../../utils/contract/tool.js';

/** 取共享服务；未装配时抛错 */
export function requireServices(deps: ToolDeps | undefined): ToolServices {
  const services = deps?.services;
  if (services === undefined) throw new Error('缺少业务服务，无法执行本机操作。');
  return services;
}
