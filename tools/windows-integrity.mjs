/**
 * Windows 完整性级别（Mandatory Integrity Level）读取
 *
 * 职责：把进程与文件/目录的完整性级别读成 SID RID，供启动前诊断与外部 Electron 运行时校验，
 *       不依赖 `icacls` 的本地化文案；只读，不修改任何 ACL 或标签。
 * 边界：只支持 Windows；非 Windows 返回 `supported: false`。PowerShell 不可用时退回 icacls 解析。
 */
import { execFile, spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const helper = join(here, 'windows-integrity.ps1');

/** SID 子权威（RID）到完整性级别的映射；0 表示对象没有显式标签，Windows 按 Medium 处理。 */
const RID_LEVELS = new Map([
  [0x0000, 'medium'],
  [0x1000, 'low'],
  [0x2000, 'medium'],
  [0x3000, 'high'],
  [0x4000, 'system']
]);

/** 统一用绝对路径的小写形式做 Map 键：Windows 路径大小写不敏感。 */
function keyOf(path) {
  return resolve(path).toLowerCase();
}

function classify(rid) {
  if (!Number.isInteger(rid)) return { level: 'unknown', explicit: false, error: 'unreadable' };
  if (rid < 0) {
    // GetNamedSecurityInfo 的 Win32 错误码取负；-2 就是 ERROR_FILE_NOT_FOUND。
    return { level: 'unknown', explicit: false, error: rid === -2 ? 'not-found' : `win32-${-rid}` };
  }
  if (RID_LEVELS.has(rid)) {
    return { level: RID_LEVELS.get(rid), explicit: rid !== 0, error: undefined };
  }
  // 少数系统版本会在级别位之外带标志位，按范围归并即可。
  const level =
    rid >= 0x4000 ? 'system' : rid >= 0x3000 ? 'high' : rid >= 0x2000 ? 'medium' : 'low';
  return { level, explicit: true, error: undefined };
}

function entryFor(path, rid, source) {
  const parsed = classify(rid);
  return { path, rid, source, exists: parsed.error !== 'not-found', ...parsed };
}

/** 把 PowerShell 的 JSON（或 icacls 解析结果）包装成统一的读取结果。 */
function createResult(source, processEntry, pathEntries, error) {
  return {
    supported: true,
    source,
    process: processEntry,
    paths: pathEntries,
    error
  };
}

function putPath(map, entry) {
  map.set(keyOf(entry.path), entry);
}

/** 跑 PowerShell 辅助脚本：stdin 传路径 JSON，stdout 收结果 JSON。 */
function runPowerShell(paths, timeoutMs) {
  return new Promise((accept, reject) => {
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', helper],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
    );
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else accept(value);
    };
    const timer = setTimeout(() => {
      child.kill();
      finish(new Error(`读取完整性标签超时（${timeoutMs} 毫秒）`));
    }, timeoutMs);
    timer.unref?.();
    child.once('error', error => finish(error));
    child.stdin.on('error', () => {
      /* 子进程提前退出时写 stdin 会 EPIPE；退出事件会给出真正的错误。 */
    });
    child.stdout.on('data', chunk => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', chunk => {
      stderr += chunk.toString('utf8');
    });
    child.once('exit', code => {
      if (code !== 0) {
        finish(new Error(`完整性辅助脚本退出码 ${code}：${stderr.trim().slice(0, 400)}`));
        return;
      }
      const start = stdout.indexOf('{');
      const end = stdout.lastIndexOf('}');
      if (start < 0 || end <= start) {
        finish(new Error(`完整性辅助脚本没有输出 JSON：${stdout.trim().slice(0, 400)}`));
        return;
      }
      try {
        finish(undefined, JSON.parse(stdout.slice(start, end + 1)));
      } catch (error) {
        finish(new Error(`完整性辅助脚本输出无法解析：${error.message}`));
      }
    });
    child.stdin.end(JSON.stringify({ paths }));
  });
}

function payloadToResult(payload) {
  const map = new Map();
  for (const [path, rid] of Object.entries(payload.paths ?? {})) {
    putPath(map, entryFor(path, Number(rid), 'powershell'));
  }
  const processRid = Number(payload.process);
  return createResult(
    'powershell',
    Number.isInteger(processRid) ? entryFor('process', processRid, 'powershell') : null,
    map,
    null
  );
}

/** icacls 在部分系统上按控制台代码页输出中文；同时按 UTF-8 与 GBK 解码再匹配。 */
function decodeConsole(buffer) {
  const utf8 = buffer.toString('utf8');
  let gbk = '';
  try {
    gbk = new TextDecoder('gbk').decode(buffer);
  } catch {
    /* 没有 GBK 解码器时只用 UTF-8。 */
  }
  return `${utf8}\n${gbk}`;
}

/** 解析 icacls 文本里的 Mandatory Label 行；识别不了返回 `undefined`。 */
function parseIcacls(path, text) {
  const sid = /S-1-16-(\d+)/.exec(text);
  if (sid) return entryFor(path, Number(sid[1]), 'icacls');
  const lines = text.split(/\r?\n/);
  const labelLine = lines.find(
    line =>
      /Mandatory Label|强制标签|強制標籤|Integrit/i.test(line) ||
      /(Low|Medium|High|低|中|高)\s*(Mandatory Level|强制级别|完整性)/i.test(line)
  );
  if (!labelLine) {
    // 没有 Mandatory Label 行：对象没有显式标签，Windows 按 Medium 处理。
    return entryFor(path, 0, 'icacls');
  }
  if (/Low|低/i.test(labelLine)) return entryFor(path, 0x1000, 'icacls');
  if (/Medium|中/i.test(labelLine)) return entryFor(path, 0x2000, 'icacls');
  if (/High|高/i.test(labelLine)) return entryFor(path, 0x3000, 'icacls');
  if (/System|系统/i.test(labelLine)) return entryFor(path, 0x4000, 'icacls');
  return entryFor(path, -999, 'icacls');
}

/** PowerShell 路线不可用时的兜底：whoami 读进程，icacls 逐个读路径。 */
async function readWithIcacls(paths) {
  const map = new Map();
  let processEntry = null;
  try {
    const { stdout } = await execFileAsync('whoami', ['/groups', '/fo', 'csv'], {
      windowsHide: true,
      encoding: 'buffer',
      timeout: 10_000
    });
    const match = /S-1-16-(\d+)/.exec(decodeConsole(stdout));
    if (match) processEntry = entryFor('process', Number(match[1]), 'icacls');
  } catch {
    /* 读不到进程级别时留空，调用方按「未知」处理。 */
  }
  for (const path of paths) {
    try {
      const { stdout } = await execFileAsync('icacls', [path], {
        windowsHide: true,
        encoding: 'buffer',
        timeout: 10_000,
        maxBuffer: 4 * 1024 * 1024
      });
      putPath(map, parseIcacls(path, decodeConsole(stdout)));
    } catch {
      putPath(map, entryFor(path, -2, 'icacls'));
    }
  }
  return createResult('icacls', processEntry, map, null);
}

/**
 * 读取当前进程与一组路径的完整性级别。
 *
 * 返回 `{ supported, source, process, paths, error }`；`paths` 以绝对路径小写为键，
 * 用 `integrityOf(result, path)` 取值。读取失败不抛错，`error` 里保留原因。
 */
export async function readIntegrity(paths = [], options = {}) {
  if (process.platform !== 'win32') {
    return { supported: false, source: 'none', process: null, paths: new Map(), error: null };
  }
  const unique = [...new Set(paths.filter(path => typeof path === 'string' && path.length > 0))];
  const timeoutMs = options.timeoutMs ?? 20_000;
  try {
    const payload = await runPowerShell(unique, timeoutMs);
    if (payload?.ok === true) return payloadToResult(payload);
    throw new Error('辅助脚本没有返回 ok');
  } catch (error) {
    try {
      const fallback = await readWithIcacls(unique);
      fallback.error = error.message;
      return fallback;
    } catch (fallbackError) {
      return {
        supported: true,
        source: 'none',
        process: null,
        paths: new Map(),
        error: `${error.message}；icacls 兜底也失败：${fallbackError.message}`
      };
    }
  }
}

/** 按路径取完整性条目；不存在或未读取返回 `null`。 */
export function integrityOf(result, path) {
  return result?.paths?.get(keyOf(path)) ?? null;
}

/** 中文简称：Low / Medium / High / System / 未知 / 不存在。 */
export function describeIntegrity(entry) {
  if (!entry) return '未知';
  if (entry.exists === false) return '不存在';
  if (entry.level === 'low') return 'Low';
  if (entry.level === 'medium') return 'Medium';
  if (entry.level === 'high') return 'High';
  if (entry.level === 'system') return 'System';
  return '未知';
}

/** 是否为 Low。只有确定读到 Low 才返回 true。 */
export function isLow(entry) {
  return entry?.level === 'low';
}

/** 诊断用的补充说明：未显式设置时说明 Windows 的默认行为。 */
export function integrityDetail(entry) {
  if (!entry) return '未读取';
  if (entry.exists === false) return '路径不存在';
  if (entry.error) return `读取失败（${entry.error}）`;
  if (!entry.explicit) return '未显式设置，按 Medium 处理';
  return `SID 子权威 0x${entry.rid.toString(16)}`;
}
