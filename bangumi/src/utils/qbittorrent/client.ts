/**
 * qBittorrent Web API 客户端
 *
 * 职责：登录、认证缓存、请求重试、添加任务与任务查询。
 * 边界：只管 HTTP；目录与记录由 downloads 域决定。
 */
import { AppError } from '../error/index.js';
import type { AddTorrentInput, QbTorrentInfo } from './types.js';

/** 单次请求默认超时 */
const DEFAULT_TIMEOUT_MS = 8_000;

/** 添加任务的超时，等内容校验与落盘 */
const ADD_TIMEOUT_MS = 30_000;

/** 登录失败的提示 */
const AUTH_MESSAGE = 'qBittorrent 认证失败，请检查用户名和密码。';

/** 连不上的提示 */
const UNREACHABLE_MESSAGE =
  '无法连接 qBittorrent WebUI：请先启动 qBittorrent，并在「工具 → 选项 → Web UI」启用 Web 界面。';

/** 可注入的 fetch 形状 */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** 客户端入参 */
export interface QbClientOptions {
  /** Web UI 根地址，已规范化 */
  baseUrl: string;
  /** 用户名 */
  username: string;
  /** 密码 */
  password: string;
  /** 单次请求超时 */
  timeoutMs?: number;
  /** 测试注入的 fetch */
  fetchImpl?: FetchLike;
}

/** 登录并缓存 SID，认证失效后自动重登 */
export class QbClient {
  private readonly baseUrl: string;
  private readonly username: string;
  private readonly password: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: FetchLike;
  private sid: string | null = null;
  private loggedIn = false;
  private loginPromise: Promise<void> | null = null;

  constructor(options: QbClientOptions) {
    this.baseUrl = options.baseUrl;
    this.username = options.username;
    this.password = options.password;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  }

  /** 清掉认证缓存，设置变更后调用 */
  clearAuth(): void {
    this.sid = null;
    this.loggedIn = false;
    this.loginPromise = null;
  }

  /** 登录一次；并发调用共用同一个请求 */
  private async login(): Promise<void> {
    if (this.loginPromise !== null) return await this.loginPromise;
    this.loginPromise = (async () => {
      const body = new URLSearchParams({ username: this.username, password: this.password });
      const response = await this.raw('/api/v2/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          referer: this.baseUrl
        },
        body: body.toString()
      });
      const text = (await response.text()).trim().toLowerCase();
      if (!response.ok || text.includes('fails')) {
        throw new AppError('QB_AUTH_FAILED', AUTH_MESSAGE);
      }
      this.sid = extractSid(response);
      this.loggedIn = true;
    })().finally(() => {
      this.loginPromise = null;
    });
    return await this.loginPromise;
  }

  /** 发一次原始请求；只负责超时与网络错误翻译 */
  private async raw(
    path: string,
    init: RequestInit,
    timeoutMs = this.timeoutMs
  ): Promise<Response> {
    const timeout = AbortSignal.timeout(timeoutMs);
    try {
      return await this.fetchImpl(`${this.baseUrl}${path}`, { ...init, signal: timeout });
    } catch {
      if (timeout.aborted) {
        throw new AppError('QB_TIMEOUT', `qBittorrent 请求超时（>${timeoutMs}ms）。`);
      }
      throw new AppError('QB_NOT_RUNNING', UNREACHABLE_MESSAGE);
    }
  }

  /** 确保已登录；qB 对回环地址可能免登录，因此不强制拿到 SID */
  private async ensureLogin(): Promise<void> {
    if (this.loggedIn) return;
    await this.login();
  }

  /** 发一次带认证的请求；403/401 时重登一次 */
  private async request(
    path: string,
    init: RequestInit,
    timeoutMs = this.timeoutMs
  ): Promise<Response> {
    await this.ensureLogin();
    const send = (): Promise<Response> =>
      this.raw(
        path,
        {
          ...init,
          headers: {
            referer: this.baseUrl,
            ...(this.sid === null ? {} : { cookie: this.sid }),
            ...(init.headers as Record<string, string> | undefined)
          }
        },
        timeoutMs
      );
    let response = await send();
    if (response.status === 403 || response.status === 401) {
      this.clearAuth();
      await this.ensureLogin();
      response = await send();
    }
    return response;
  }

  /** 探活并取版本；失败抛带中文原因的 AppError */
  async test(): Promise<string> {
    const response = await this.request('/api/v2/app/version', { method: 'GET' });
    if (!response.ok) {
      throw new AppError(
        'QB_HTTP_ERROR',
        response.status === 403
          ? AUTH_MESSAGE
          : `qBittorrent WebUI 返回异常状态码 HTTP ${response.status}。`
      );
    }
    return (await response.text()).trim();
  }

  /** 添加种子或磁力；返回 qBittorrent 的确认正文 */
  async add(input: AddTorrentInput): Promise<string> {
    if (input.torrent === undefined && (input.magnet ?? '') === '') {
      throw new AppError('QB_ADD_FAILED', '没有可提交的种子或磁力链接。');
    }
    const form = new FormData();
    form.append('savepath', input.savePath);
    form.append('autoTMM', 'false');
    if (input.category.trim() !== '') form.append('category', input.category.trim());
    form.append('tags', 'bgm-assistant');
    if (input.torrent !== undefined) {
      const bytes = new Uint8Array(input.torrent);
      form.append(
        'torrents',
        new Blob([bytes], { type: 'application/x-bittorrent' }),
        'release.torrent'
      );
    } else {
      form.append('urls', input.magnet ?? '');
    }
    const response = await this.request(
      '/api/v2/torrents/add',
      { method: 'POST', body: form },
      ADD_TIMEOUT_MS
    );
    const text = (await response.text()).trim();
    if (!response.ok || text.toLowerCase().includes('fails')) {
      throw new AppError(
        'QB_ADD_FAILED',
        `qBittorrent 添加任务失败：${text === '' ? `HTTP ${response.status}` : text}`
      );
    }
    return text;
  }

  /** 查询任务；可按 hash 过滤 */
  async list(hashes?: readonly string[]): Promise<QbTorrentInfo[]> {
    const query =
      hashes === undefined || hashes.length === 0
        ? ''
        : `?hashes=${encodeURIComponent(hashes.join('|'))}`;
    const response = await this.request(`/api/v2/torrents/info${query}`, { method: 'GET' });
    if (!response.ok) {
      throw new AppError('QB_HTTP_ERROR', `qBittorrent 任务查询失败（HTTP ${response.status}）。`);
    }
    const body: unknown = await response.json().catch(() => null);
    if (!Array.isArray(body)) return [];
    return body.map(torrentOf).filter((item): item is QbTorrentInfo => item !== null);
  }

  /** 暂停任务；5.x 用 stop，更早的版本只有 pause */
  async pause(hashes: readonly string[]): Promise<void> {
    await this.action(['/api/v2/torrents/stop', '/api/v2/torrents/pause'], hashes, '暂停');
  }

  /** 继续任务；5.x 用 start，更早的版本只有 resume */
  async resume(hashes: readonly string[]): Promise<void> {
    await this.action(['/api/v2/torrents/start', '/api/v2/torrents/resume'], hashes, '继续');
  }

  /** 删除任务；deleteFiles 决定是否连文件一起删 */
  async delete(hashes: readonly string[], deleteFiles: boolean): Promise<void> {
    if (hashes.length === 0) throw new AppError('INVALID_INPUT', '没有指定要删除的任务。');
    const body = new URLSearchParams({
      hashes: hashes.join('|'),
      deleteFiles: deleteFiles ? 'true' : 'false'
    });
    const response = await this.request('/api/v2/torrents/delete', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    if (!response.ok) {
      throw new AppError('QB_HTTP_ERROR', `qBittorrent 删除任务失败（HTTP ${response.status}）。`);
    }
  }

  /** 依次尝试候选接口，第一个非 404 的结果算数 */
  private async action(
    paths: readonly string[],
    hashes: readonly string[],
    label: string
  ): Promise<void> {
    if (hashes.length === 0) throw new AppError('INVALID_INPUT', '没有指定要操作的任务。');
    const body = new URLSearchParams({ hashes: hashes.join('|') });
    let lastStatus = 0;
    for (const path of paths) {
      const response = await this.request(path, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: body.toString()
      });
      if (response.ok) return;
      lastStatus = response.status;
      if (response.status !== 404) break;
    }
    throw new AppError('QB_HTTP_ERROR', `qBittorrent ${label}任务失败（HTTP ${lastStatus}）。`);
  }
}

/** 从响应头取 SID */
function extractSid(response: Response): string | null {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  const cookies =
    typeof headers.getSetCookie === 'function'
      ? headers.getSetCookie()
      : [response.headers.get('set-cookie') ?? ''];
  for (const cookie of cookies) {
    const match = /\bSID=([^;]+)/.exec(cookie);
    if (match?.[1] !== undefined) return `SID=${match[1]}`;
  }
  return null;
}

/** 取字符串字段 */
function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** 取数字字段 */
function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** 一条任务字段裁剪 */
function torrentOf(raw: unknown): QbTorrentInfo | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const hash = text(row.hash).toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(hash)) return null;
  return {
    hash,
    name: text(row.name),
    state: text(row.state),
    progress: Math.max(0, Math.min(1, number(row.progress))),
    size: number(row.size),
    downloaded: number(row.downloaded),
    amountLeft: number(row.amount_left),
    dlspeed: number(row.dlspeed),
    savePath: text(row.save_path),
    category: text(row.category),
    addedOn: number(row.added_on)
  };
}
