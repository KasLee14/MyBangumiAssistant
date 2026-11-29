/** 入口判定：本应用只留 Web 与 Pi 原生单次输出（print / json / rpc）。 */
import { VERSION } from "@earendil-works/pi-coding-agent";
import type { Args } from "@earendil-works/pi-coding-agent";
import { AppError } from "../utils/error/index.js";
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
 * 判定入口是否具备运行条件。
 *
 * 终端交互入口已经移除：没有 web 子命令、没有 rpc、也不列模型时，必须给一条消息，
 * 否则 print 会拿着空消息跑一轮什么也不做的会话。
 */
export function resolveEntry(
  options: LauncherOptions,
  args: Args,
): { interactive: boolean } {
  /** 有终端只让错误提示更贴合现场，不改变入口形态。 */
  const interactive =
    !options.web &&
    !args.print &&
    args.mode === undefined &&
    process.stdin.isTTY &&
    process.stdout.isTTY;
  if (
    options.web === undefined &&
    args.mode !== "rpc" &&
    !args.listModels &&
    args.messages.length === 0
  ) {
    throw new AppError(
      "MESSAGE_REQUIRED",
      `${interactive ? "终端交互模式已移除；" : ""}请使用 web 子命令、--print "消息" 或 --mode rpc。`,
    );
  }
  return { interactive };
}
