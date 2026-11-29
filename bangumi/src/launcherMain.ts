/**
 * 宿主入口
 *
 * 职责：全宿主唯一入口；后续在这里向宿主编排注入工具面，其余全部封装在 utils/。
 * 边界：只表达注入；参数解析、装配、分派与释放都在 utils/launcher，不在这里出现。
 */
import { runHost } from './utils/launcher/index.js';

/** 唯一入口：交给宿主编排 */
export function launcherMain(argv = process.argv.slice(2)): Promise<number> {
  return runHost(argv);
}
