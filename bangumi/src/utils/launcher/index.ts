/**
 * 宿主编排
 *
 * 职责：按「解析参数 → 早退 → 装配 → 分派 → 释放」编排；调用方是 src/launcherMain.ts。
 * 边界：只做编排与选择；运行时构造在 agent/runtime，循环驱动在 Pi。
 */
import type { HostCapability } from "../contract/tool.js";
import { installToolCatalog } from "../web/tool-view.js";
import { parseLauncherArgs } from "./args/index.js";
import { reportInfo } from "./entry.js";
import { assembleHost } from "./host.js";
import { runEntry } from "./run/index.js";
import { buildToolCatalog } from "./tool-catalog.js";
import type { LauncherOptions } from "./types.js";

/** 宿主编排：装配、分派并在结束时释放 */
export async function runHost(
  argv: string[],
  capability: HostCapability,
): Promise<number> {
  /** 解析参数 */
  const options: LauncherOptions = parseLauncherArgs(argv);
  /** --help / --version分支 */
  const early = reportInfo(options.pi);
  if (early !== undefined) return early;
  /** 目录投影：由注入的清单算一次，呈现装配与 /api/tools 共用同一份。 */
  const catalog = buildToolCatalog(capability.tools);
  /** 呈现装配：工具目录是过程区投影的唯一数据源，先注入再建会话。 */
  installToolCatalog(catalog);
  /** 宿主装配：目录、隔离、会话与代理等全部副作用都集中在这一步。 */
  const host = await assembleHost(options, capability, catalog);
  try {
    /** 运行分派：await 让 finally 等到运行结束，而不是在 promise 未完成时就 close 宿主。 */
    return await runEntry(host); // 建运行时 + 选入口
    /** 释放路径：正常返回或抛异常都进入释放；异常本身照常向上抛给 launcherMain 的 safeError。 */
  } finally {
    /** 关闭句柄：在 finally 里 await close，保证异常路径也把宿主关干净。 */
    await host.close(); // 释放顺序只由句柄负责
  }
}
