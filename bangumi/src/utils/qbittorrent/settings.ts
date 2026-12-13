/**
 * 下载设置与 WebUI 密码
 *
 * 职责：读写设置文件，用 Windows DPAPI 保存密码并在需要时解出。
 * 边界：密码不进设置接口、日志或订阅文件；只在登录 qB 时短时驻留内存。
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import type { DownloadSettingsPayload } from '@bgm/contract';

import { AppError } from '../error/index.js';
import {
  DEFAULT_DOWNLOAD_SETTINGS,
  MAX_CHECK_INTERVAL,
  MIN_CHECK_INTERVAL,
  type DownloadSettings,
  type DownloadSettingsFile
} from './types.js';

/** 设置文件名 */
const SETTINGS_FILE = 'bgm-download-settings.json';

/** 密码文件名 */
const SECRET_FILE = 'bgm-download-secret.json';

/** 设置文件版本 */
const VERSION = 1;

/** 回环主机名 */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

/** PowerShell 超时 */
const DPAPI_TIMEOUT_MS = 5_000;

/** 解密缓存：同一文件只解一次 */
let secretCache: { path: string; mtimeMs: number; value: string | null } | null = null;

/** 判断是否回环地址 */
export function isLoopbackBaseUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return LOOPBACK_HOSTS.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** 规范化 WebUI 地址；非本机回环直接拒绝 */
export function normalizeBaseUrl(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, '');
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new AppError('INVALID_INPUT', 'qBittorrent 地址格式不正确，例如 http://127.0.0.1:8080。');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AppError('INVALID_INPUT', 'qBittorrent 地址只支持 http 或 https。');
  }
  if (!LOOPBACK_HOSTS.has(url.hostname.toLowerCase())) {
    throw new AppError(
      'INVALID_INPUT',
      '首期只支持本机 qBittorrent，请填写 127.0.0.1 / localhost。'
    );
  }
  if (url.username !== '' || url.password !== '') {
    throw new AppError('INVALID_INPUT', '地址里不要带用户名或密码。');
  }
  if (url.pathname !== '/' && url.pathname !== '') {
    throw new AppError('INVALID_INPUT', '地址只填协议、主机和端口，不要带路径。');
  }
  return url.origin;
}

/** 默认下载根目录 */
function defaultDownloadRoot(): string {
  return join(homedir(), 'Downloads', 'Bangumi');
}

/** 校验并补齐设置 */
function normalizeSettings(raw: unknown): DownloadSettings {
  const row =
    raw !== null && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const baseUrl =
    typeof row.baseUrl === 'string' && row.baseUrl.trim() !== ''
      ? normalizeBaseUrl(row.baseUrl)
      : DEFAULT_DOWNLOAD_SETTINGS.baseUrl;
  const downloadRoot =
    typeof row.downloadRoot === 'string' && row.downloadRoot.trim() !== ''
      ? row.downloadRoot.trim()
      : defaultDownloadRoot();
  const interval =
    typeof row.checkIntervalMinutes === 'number' && Number.isFinite(row.checkIntervalMinutes)
      ? Math.max(
          MIN_CHECK_INTERVAL,
          Math.min(MAX_CHECK_INTERVAL, Math.round(row.checkIntervalMinutes))
        )
      : DEFAULT_DOWNLOAD_SETTINGS.checkIntervalMinutes;
  return {
    baseUrl,
    username:
      typeof row.username === 'string'
        ? row.username.trim().slice(0, 100)
        : DEFAULT_DOWNLOAD_SETTINGS.username,
    downloadRoot,
    category:
      typeof row.category === 'string' && row.category.trim() !== ''
        ? row.category.trim().slice(0, 64)
        : DEFAULT_DOWNLOAD_SETTINGS.category,
    autoCheckEnabled:
      typeof row.autoCheckEnabled === 'boolean'
        ? row.autoCheckEnabled
        : DEFAULT_DOWNLOAD_SETTINGS.autoCheckEnabled,
    checkIntervalMinutes: interval,
    checkOnStartup:
      typeof row.checkOnStartup === 'boolean'
        ? row.checkOnStartup
        : DEFAULT_DOWNLOAD_SETTINGS.checkOnStartup
  };
}

/** 读设置；文件缺失或损坏时回默认值 */
export function readDownloadSettings(agentDir: string): DownloadSettings {
  const path = join(agentDir, SETTINGS_FILE);
  if (!existsSync(path)) return normalizeSettings(null);
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf-8'));
    const row =
      parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>).settings
        : null;
    return normalizeSettings(row);
  } catch {
    return normalizeSettings(null);
  }
}

/** 把保存入参校验成设置 */
export function settingsFromPayload(payload: DownloadSettingsPayload): DownloadSettings {
  const baseUrl = normalizeBaseUrl(payload.baseUrl);
  const downloadRoot = payload.downloadRoot.trim();
  if (downloadRoot === '') {
    throw new AppError('INVALID_INPUT', '请填写下载根目录。');
  }
  const interval = Math.round(payload.checkIntervalMinutes);
  if (!Number.isFinite(interval)) {
    throw new AppError('INVALID_INPUT', '检查间隔必须是数字。');
  }
  return {
    baseUrl,
    username: payload.username.trim().slice(0, 100),
    downloadRoot,
    category: payload.category.trim().slice(0, 64) || DEFAULT_DOWNLOAD_SETTINGS.category,
    autoCheckEnabled: payload.autoCheckEnabled,
    checkIntervalMinutes: Math.max(MIN_CHECK_INTERVAL, Math.min(MAX_CHECK_INTERVAL, interval)),
    checkOnStartup: payload.checkOnStartup
  };
}

/** 写设置；先建目录再原子替换 */
export function writeDownloadSettings(agentDir: string, settings: DownloadSettings): void {
  const path = join(agentDir, SETTINGS_FILE);
  const body: DownloadSettingsFile = { version: VERSION, settings };
  try {
    mkdirSync(agentDir, { recursive: true });
    writeFileSync(path, `${JSON.stringify(body, null, 2)}\n`, 'utf-8');
  } catch (error) {
    throw new AppError(
      'DOWNLOAD_SETTINGS_WRITE_FAILED',
      `保存下载设置失败：${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/** 是否保存过密码；不解密 */
export function hasQbPassword(agentDir: string): boolean {
  return existsSync(join(agentDir, SECRET_FILE));
}

/** 读取密码文件形状 */
interface SecretFile {
  /** 加密方案：dpapi 或 plain */
  scheme: 'dpapi' | 'plain';
  /** 密文或 base64 正文 */
  value: string;
}

/** 读密码文件 */
function readSecretFile(agentDir: string): SecretFile | null {
  const path = join(agentDir, SECRET_FILE);
  if (!existsSync(path)) return null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf-8'));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const row = parsed as Record<string, unknown>;
    if (typeof row.value !== 'string' || row.value === '') return null;
    return { scheme: row.scheme === 'dpapi' ? 'dpapi' : 'plain', value: row.value };
  } catch {
    return null;
  }
}

/** 调一次 PowerShell，从 stdin 收 base64、从 stdout 回 base64 */
function runPowerShell(script: string, input: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore']
    });
    let output = '';
    let settled = false;
    const finish = (error: Error | null, value: string): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error === null) resolve(value);
      else reject(error);
    };
    const timer = setTimeout(() => {
      child.kill();
      finish(new Error('DPAPI 调用超时'), '');
    }, DPAPI_TIMEOUT_MS);
    child.stdout.setEncoding('utf-8');
    child.stdout.on('data', (chunk: string) => {
      output += chunk;
    });
    child.on('error', error => finish(error, ''));
    child.on('close', code => {
      if (code === 0 && output.trim() !== '') finish(null, output.trim());
      else finish(new Error(`DPAPI 调用失败（退出码 ${String(code)}）`), '');
    });
    child.stdin.on('error', () => undefined);
    child.stdin.end(input);
  });
}

/** DPAPI 保护一段文本 */
async function protectWithDpapi(value: string): Promise<string> {
  const script =
    "$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;" +
    '$raw=[Console]::In.ReadToEnd().Trim();' +
    '$bytes=[Convert]::FromBase64String($raw);' +
    '$enc=[System.Security.Cryptography.ProtectedData]::Protect($bytes,$null,"CurrentUser");' +
    '[Console]::Out.Write([Convert]::ToBase64String($enc))';
  return await runPowerShell(script, Buffer.from(value, 'utf-8').toString('base64'));
}

/** DPAPI 解开一段文本 */
async function unprotectWithDpapi(value: string): Promise<string> {
  const script =
    "$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;" +
    '$raw=[Console]::In.ReadToEnd().Trim();' +
    '$bytes=[Convert]::FromBase64String($raw);' +
    '$plain=[System.Security.Cryptography.ProtectedData]::Unprotect($bytes,$null,"CurrentUser");' +
    '[Console]::Out.Write([Convert]::ToBase64String($plain))';
  const encoded = await runPowerShell(script, value);
  return Buffer.from(encoded, 'base64').toString('utf-8');
}

/** 保存密码；空串表示清除。Windows 走 DPAPI，其它平台退化为受限文件 */
export async function writeQbPassword(agentDir: string, password: string): Promise<void> {
  const path = join(agentDir, SECRET_FILE);
  secretCache = null;
  if (password === '') {
    try {
      rmSync(path, { force: true });
    } catch {
      /* 文件不存在时无需处理 */
    }
    return;
  }
  let secret: SecretFile;
  if (process.platform === 'win32') {
    try {
      secret = { scheme: 'dpapi', value: await protectWithDpapi(password) };
    } catch {
      secret = { scheme: 'plain', value: Buffer.from(password, 'utf-8').toString('base64') };
    }
  } else {
    secret = { scheme: 'plain', value: Buffer.from(password, 'utf-8').toString('base64') };
  }
  try {
    mkdirSync(agentDir, { recursive: true });
    writeFileSync(path, `${JSON.stringify({ version: VERSION, ...secret })}\n`, {
      encoding: 'utf-8',
      mode: 0o600
    });
  } catch (error) {
    throw new AppError(
      'DOWNLOAD_SECRET_WRITE_FAILED',
      `保存 qBittorrent 密码失败：${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/** 读密码；没有或解不开返回 null。结果按文件修改时间缓存 */
export async function readQbPassword(agentDir: string): Promise<string | null> {
  const path = join(agentDir, SECRET_FILE);
  if (!existsSync(path)) return null;
  let mtimeMs = 0;
  try {
    mtimeMs = statSync(path).mtimeMs;
  } catch {
    return null;
  }
  if (secretCache !== null && secretCache.path === path && secretCache.mtimeMs === mtimeMs) {
    return secretCache.value;
  }
  const secret = readSecretFile(agentDir);
  let value: string | null = null;
  if (secret !== null) {
    if (secret.scheme === 'plain') {
      value = Buffer.from(secret.value, 'base64').toString('utf-8');
    } else if (process.platform === 'win32') {
      try {
        value = await unprotectWithDpapi(secret.value);
      } catch {
        value = null;
      }
    }
  }
  secretCache = { path, mtimeMs, value };
  return value;
}
