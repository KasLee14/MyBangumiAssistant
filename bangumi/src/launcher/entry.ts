/** 入口形态判定：决定 Pi 用交互界面、单次输出、JSON/RPC 还是 Web。 */
import { VERSION } from "@earendil-works/pi-coding-agent";
import type { Args } from "@earendil-works/pi-coding-agent";
import { AppError } from "../support/errors.js";
import type { TraceOptions } from "../tracing/schema.js";
import { help } from "./args/index.js";
import type { LauncherOptions } from "./types.js";

/** --help / --version 只打印即结束；返回 undefined 表示继续启动。 */
export function reportInfo(args: Args): number | undefined {
  if (args.help) {
    process.stdout.write(help);
    return 0;
  }
  if (args.version) {
    process.stdout.write(`MyBangumiAssistant Pi ${VERSION}\n`);
    return 0;
  }
  return undefined;
}

/**
 * trace 的入口标记：web 优先，其次 Pi 的 mode，最后才区分交互与单次输出。
 *
 * 用顺序 return 而不是嵌套三元：优先级就是从上到下，加第五种入口只需加一行；
 * 显式返回类型让每个字面量自动收窄，不必逐分支写 `as const`。
 */
function traceEntryPoint(
  options: LauncherOptions,
  args: Args,
  interactive: boolean,
): NonNullable<TraceOptions["entryPoint"]> {
  if (options.web) return "web";
  if (args.mode === "rpc") return "rpc";
  if (args.mode === "json") return "json";
  return interactive ? "cli" : "print";
}

/**
 * 判定入口形态，并给 trace 打上入口标记。
 *
 * 顺序有意义：`interactive` 要先算出来，trace 的 cli/print 二选一与 TTY 校验都依赖它；
 * web 与 rpc/json 的判定又排在 interactive 之前——换序会让 trace 记错入口。
 */
export function resolveEntry(
  options: LauncherOptions,
  args: Args,
): { interactive: boolean; trace: TraceOptions | undefined } {
  const interactive =
    !options.web &&
    !args.print &&
    args.mode === undefined &&
    process.stdin.isTTY &&
    process.stdout.isTTY;
  const trace = options.trace
    ? {
        ...options.trace,
        entryPoint: traceEntryPoint(options, args, interactive),
      }
    : undefined;
  if (
    !interactive &&
    options.web === undefined &&
    args.mode !== "rpc" &&
    !args.listModels &&
    args.messages.length === 0
  ) {
    throw new AppError(
      "TTY_REQUIRED",
      '交互模式需要终端；单次运行请使用 --print "消息"，浏览器界面请使用 web 子命令。',
    );
  }
  return { interactive, trace };
}
