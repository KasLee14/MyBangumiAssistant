/** 数据目录推导与创建：目录副作用只在这个文件发生。 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Args } from "@earendil-works/pi-coding-agent";
import type { LauncherOptions } from "../types.js";

/** 一次运行用到的全部目录。 */
export interface SessionPaths {
  cwd: string;
  agentDir: string;
  authDir: string;
  sessionDir: string;
}

/** 纯推导：不创建目录，便于单独核对路径规则（cwd 取进程工作目录）。 */
export function sessionPaths(
  options: LauncherOptions,
  args: Args,
): SessionPaths {
  const agentDir = join(options.dataDir, "pi");
  const authDir = join(options.dataDir, "auth");
  const cwd = process.cwd();
  const sessionDir = args.sessionDir
    ? resolve(args.sessionDir)
    : join(agentDir, "sessions");
  return { cwd, agentDir, authDir, sessionDir };
}

/** 两个数据目录必须在任何 Pi 调用之前建好：Pi 的缓存与会话都会落在其下。 */
export function ensureDirs(
  paths: Pick<SessionPaths, "agentDir" | "authDir">,
): void {
  mkdirSync(paths.agentDir, { recursive: true });
  mkdirSync(paths.authDir, { recursive: true });
}
