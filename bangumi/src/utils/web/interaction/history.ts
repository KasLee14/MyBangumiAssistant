/**
 * 场景执行历史
 *
 * 职责：保留近期步骤和截图及每条用例的最新证据。
 * 边界：不保存原始响应与会话正文。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { InteractionRecordView } from '@bgm/contract';

import { repoRoot } from '../visual/store.js';
import type { InteractionCaseResult } from './types.js';
import { toInteractionRun } from './views.js';

/** 本机记录 */
function file(): string {
  return join(repoRoot(), 'runtime', 'interaction', 'history.json');
}

/** 最新在前 */
export function history(): InteractionRecordView[] {
  return existsSync(file())
    ? (JSON.parse(readFileSync(file(), 'utf8')) as InteractionRecordView[])
    : [];
}

/** 网络和模型配置异常单独提示 */
export function blocked(message = ''): boolean {
  return /BGM_NETWORK_ERROR|BGM_TIMEOUT|ERR_CONNECTION|ERR_PROXY|ERR_INTERNET|没有可用模型|未配置模型/.test(
    message
  );
}

/** 单次运行原子写入 */
export function record(result: InteractionCaseResult): void {
  const row = {
    ...toInteractionRun(result),
    at: Date.now(),
    blocked: blocked(result.message)
  };
  mkdirSync(join(repoRoot(), 'runtime', 'interaction'), { recursive: true });
  const tmp = file() + '.' + process.pid;
  const seen = new Set<string>();
  const recent = [row, ...history()].filter((item, index) => {
    const keep = index < 100 || !seen.has(item.caseId);
    seen.add(item.caseId);
    return keep;
  });
  writeFileSync(tmp, JSON.stringify(recent));
  renameSync(tmp, file());
}
