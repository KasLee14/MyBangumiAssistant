#!/usr/bin/env node
/**
 * 启动器唯一入口
 *
 * 职责：按「解析参数 → 早退 → 装配 → 分派 → 释放」的顺序编排；每一步都在子模块里。
 * 边界：只做编排与选择；运行时构造在 agent/pi-host，循环驱动在 Pi。
 */
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { safeError } from "../support/errors.js";
import { runTraceAnalyze } from "../tracing/cli.js";
import { parseLauncherArgs } from "./args/index.js";
import { reportInfo } from "./entry.js";
import { assembleHost } from "./host.js";
import { runEntry } from "./run/index.js";

/** 启动器唯一入口：装配、分派并在结束时释放 */
export async function launcherMain(
  argv = process.argv.slice(2),
): Promise<number> {
  if (argv[0] === "trace-analyze") return runTraceAnalyze(argv);
  const options = parseLauncherArgs(argv);
  const early = reportInfo(options.pi);
  if (early !== undefined) return early;
  const host = await assembleHost(options);
  try {
    return await runEntry(host); // 建运行时 + 选入口
  } finally {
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
