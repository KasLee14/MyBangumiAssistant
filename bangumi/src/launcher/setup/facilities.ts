/** 进程级设施：交互通道、账户队列、写入额度与事实账本。 */
import { join } from "node:path";
import { createTerminalChannel, type InteractionChannel } from "../../interaction/index.js";
import {
  restoreWriteRateLimits,
  WriteRateLimiter,
} from "../../mcp/tools/write/lib/write-rate-limit.js";
import { WriteJournal } from "../../mcp/tools/write/lib/write-journal.js";
import { TaskQueue } from "../../support/task-queue.js";
import { WebInteractionChannel } from "../../web/session.js";
import type { LauncherOptions } from "../types.js";

/** Web 终端需要在浏览器里确认写入与输入登录字段；终端模式沿用 Pi 自带组件。 */
export function openFacilities(options: LauncherOptions): {
  channel: InteractionChannel;
  webChannel: WebInteractionChannel | undefined;
  accountQueue: TaskQueue;
  writeLimiter: WriteRateLimiter;
  writeJournal: WriteJournal;
} {
  const webChannel = options.web ? new WebInteractionChannel() : undefined;
  const channel: InteractionChannel = webChannel ?? createTerminalChannel();
  const accountQueue = new TaskQueue();
  const writeLimiter = new WriteRateLimiter();
  const writeJournal = new WriteJournal(
    join(options.dataDir, "writes", "operations.jsonl"),
  );
  // 额度不是从零开始：上次运行已发生的写入次数从账本重建。
  restoreWriteRateLimits(writeLimiter, writeJournal.entries());
  return { channel, webChannel, accountQueue, writeLimiter, writeJournal };
}
