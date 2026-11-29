/** 会话打开方式：四种都由 Pi 决定，宿主只选择。 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import type { Args } from "@earendil-works/pi-coding-agent";
import { AppError } from "../../utils/error/index.js";

/** 四种打开方式全由 Pi 决定；宿主只选择，不参与会话内容。 */
export function openSession(
  args: Args,
  cwd: string,
  sessionDir: string,
): SessionManager {
  if (args.session) {
    const path =
      SessionManager.findById(cwd, args.session, sessionDir) ??
      resolve(args.session);
    if (!existsSync(path))
      throw new AppError("SESSION_NOT_FOUND", "指定 Pi 会话不存在。");
    return SessionManager.open(path, sessionDir);
  }
  if (args.noSession) return SessionManager.inMemory(cwd);
  if (args.continue) return SessionManager.continueRecent(cwd, sessionDir);
  return SessionManager.create(cwd, sessionDir);
}
