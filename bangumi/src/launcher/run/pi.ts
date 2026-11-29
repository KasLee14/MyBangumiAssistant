/** Pi 原生入口：rpc 与单次输出（text / json）。 */
import {
  runPrintMode,
  runRpcMode,
  type AgentSessionRuntime,
} from "@earendil-works/pi-coding-agent";
import type { LauncherHost } from "../host.js";

/**
 * 选一个 Pi 原生入口：rpc 或单次输出。
 *
 * `ownDisposal` 必须在 runPrintMode 之前触发：print 模式自行释放运行时，抛错时同样如此，
 * 外层再释放一次就是重复 dispose。
 */
export async function runPiEntry(
  host: LauncherHost,
  runtime: AgentSessionRuntime,
): Promise<number> {
  const args = host.args;
  if (args.mode === "rpc") return await runRpcMode(runtime);
  const [initialMessage, ...messages] = args.messages;
  // 所有权交给 Pi：print 模式自行释放运行时，close() 不再碰它。
  host.releaseRuntime();
  return await runPrintMode(runtime, {
    mode: args.mode === "json" ? "json" : "text",
    messages,
    ...(initialMessage === undefined ? {} : { initialMessage }),
  });
}
