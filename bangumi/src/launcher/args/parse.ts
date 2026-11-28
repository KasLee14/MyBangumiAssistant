/** 参数扫描：本应用选项在本地消费，其余原样交给 Pi。 */
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "@earendil-works/pi-coding-agent";
import { AppError } from "../../support/errors.js";
import { policyFor, type ProxyOptions } from "../../support/proxy.js";
import type { LauncherOptions } from "../types.js";
import { APP_VALUE_FLAGS, DEFAULT_WEB_PORT, PI_PASSTHROUGH_FLAGS } from "./specs.js";
import { isPortNumber, isTimeoutMs } from "./values.js";

/** 只解析本应用自己的参数，其余交给 Pi；web 子命令先摘掉自己的开关。 */
function parsePiArgs(
  argv: string[],
  env: NodeJS.ProcessEnv,
): Omit<LauncherOptions, "web"> {
  const piArgs: string[] = [];
  let dataDir =
    env.BANGUMI_PI_HOME ??
    join(
      env.LOCALAPPDATA ?? join(homedir(), ".local", "share"),
      "MyBangumiAssistant-Pi",
    );
  let timeoutMs = 60_000;
  let proxy: ProxyOptions | undefined;
  let traceMode = env.BANGUMI_TRACE ?? "local";
  let traceDirectory = env.BANGUMI_TRACE_DIR;
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]!;
    if (arg === "--") {
      piArgs.push(...argv.slice(index));
      break;
    }
    if (APP_VALUE_FLAGS.includes(arg)) {
      const value = argv[++index];
      if (!value || value.startsWith("-"))
        throw new AppError("INVALID_ARGUMENT", `${arg} 需要一个值。`);
      if (arg === "--data-dir") dataDir = value;
      else if (arg === "--proxy") proxy = policyFor(value);
      else if (arg === "--trace") traceMode = value;
      else if (arg === "--trace-dir") traceDirectory = value;
      else {
        timeoutMs = Number(value);
        if (!isTimeoutMs(timeoutMs))
          throw new AppError(
            "INVALID_ARGUMENT",
            "--timeout 需要 1000～300000 毫秒。",
          );
      }
      continue;
    }
    if (arg === "--direct") {
      proxy = null;
      continue;
    }
    if (arg.startsWith("-") && !PI_PASSTHROUGH_FLAGS.has(arg))
      throw new AppError(
        "INVALID_ARGUMENT",
        "存在未支持的参数；使用 --help 查看入口选项。",
      );
    piArgs.push(arg);
  }
  if (!["local", "off"].includes(traceMode))
    throw new AppError(
      "INVALID_ARGUMENT",
      "--trace（或 BANGUMI_TRACE）只能是 local 或 off。",
    );
  const pi = parseArgs(piArgs);
  if (
    pi.diagnostics.some((item) => item.type === "error") ||
    pi.unknownFlags.size ||
    pi.fileArgs.length
  ) {
    throw new AppError(
      "INVALID_ARGUMENT",
      "Pi 参数无效；使用 --help 查看入口选项。",
    );
  }
  return {
    pi,
    dataDir: resolve(dataDir),
    timeoutMs,
    ...(proxy === undefined ? {} : { proxy }),
    ...(traceMode === "off"
      ? {}
      : {
          trace: {
            directory: resolve(traceDirectory ?? join(dataDir, "tracelog")),
          },
        }),
  };
}

/** 解析子命令与参数；web 入口先摘掉自己的开关 */
export function parseLauncherArgs(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
): LauncherOptions {
  if (argv[0] === "web") {
    let port = DEFAULT_WEB_PORT;
    let open = true;
    const rest: string[] = [];
    for (let index = 1; index < argv.length; index++) {
      const arg = argv[index]!;
      if (arg === "--no-open") {
        open = false;
        continue;
      }
      if (arg === "--port") {
        const value = argv[++index];
        const parsed = Number(value);
        if (!value || !isPortNumber(parsed))
          throw new AppError(
            "INVALID_ARGUMENT",
            "--port 需要 1～65535 的整数。",
          );
        port = parsed;
        continue;
      }
      rest.push(arg);
    }
    return { ...parsePiArgs(rest, env), web: { port, open } };
  }
  return parsePiArgs(argv, env);
}
