#!/usr/bin/env node
/**
 * 启动器唯一入口
 *
 * 职责：按「解析参数 → 早退 → 装配 → 分派 → 释放」的顺序编排；每一步都在子模块里。
 * 边界：只做编排与选择；运行时构造在 agent/runtime，循环驱动在 Pi。
 */
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { safeError } from "../support/errors.js";
import { runTraceAnalyze } from "../tracing/cli.js";
import { parseLauncherArgs } from "./args/index.js";
import { reportInfo } from "./entry.js";
import { assembleHost } from "./host.js";
import { runEntry } from "./run/index.js";

/** 唯一入口：装配、分派并在结束时释放 */
export async function launcherMain(
  argv = process.argv.slice(2),
): Promise<number> {
  /** --trace-analyze分支 */
  if (argv[0] === "trace-analyze") return runTraceAnalyze(argv);
  /** 解析参数 */
  const options = parseLauncherArgs(argv);
  /** --help / --version分支 */
  const early = reportInfo(options.pi);
  if (early !== undefined) return early;
  /** 宿主装配：目录、隔离、会话、代理与设施等全部副作用都集中在这一步。 */
  const host = await assembleHost(options);
  try {
    /** 运行分派：await 让 finally 等到运行结束，而不是在 promise 未完成时就 close 宿主。 */
    return await runEntry(host); // 建运行时 + 选入口
    /** 释放路径：正常返回或抛异常都进入释放；异常本身照常向上抛给 main.ts 的 safeError。 */
  } finally {
    /** 关闭句柄：在 finally 里 await close，保证异常路径也把宿主关干净。 */
    await host.close(); // 释放顺序只由句柄负责
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  launcherMain()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      const safe = safeError(error);
      process.stderr.write(`${safe.code}：${safe.message}\n`);
      process.exitCode = 1;
    });
}
