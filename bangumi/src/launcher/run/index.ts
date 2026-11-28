/** 阶段 2：建首个运行时，再按入口分派。 */
import type { LauncherHost } from "../host.js";
import { runPiEntry } from "./pi.js";
import { printModels, startRuntime } from "./runtime.js";
import { runWeb } from "./web.js";

/** 阶段 2：建首个运行时，再按入口三选一。 */
export async function runEntry(host: LauncherHost): Promise<number> {
  const runtime = await startRuntime(host);
  if (host.args.listModels) {
    printModels(runtime, host.args.listModels);
    return 0;
  }
  if (host.web !== undefined && host.webChannel !== undefined)
    return await runWeb(host, runtime, host.web, host.webChannel);
  return await runPiEntry(host, runtime);
}
