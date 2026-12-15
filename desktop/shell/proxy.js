/**
 * 桌面代理
 *
 * 职责：按环境变量或 Windows 注册表决定 Chromium 的代理线路。
 * 边界：只读配置，不改系统设置，也不发网络请求。
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 绕过本地地址的默认规则；没有 NO_PROXY 时用它。 */
const LOCAL_BYPASS = '<local>';

/** 规范化代理地址；只接受 http(s)，无效返回 null。 */
export function normalizeProxyUrl(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (text === '') return null;
  let url;
  try {
    url = new URL(text.includes('://') ? text : `http://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.hostname === '') return null;
  return `${url.protocol}//${url.host}`;
}

/** 代理规则：环境变量优先 HTTPS_PROXY，其次 HTTP_PROXY；没有返回 null。 */
export function readEnvProxy(env) {
  const https = env.HTTPS_PROXY ?? env.https_proxy ?? '';
  const http = env.HTTP_PROXY ?? env.http_proxy ?? '';
  const raw = https.trim() !== '' ? https : http;
  const proxyRules = normalizeProxyUrl(raw);
  if (proxyRules === null) return null;
  const bypass = (env.NO_PROXY ?? env.no_proxy ?? '').trim();
  return { source: 'env', proxyRules, proxyBypassRules: bypass === '' ? LOCAL_BYPASS : bypass };
}

/**
 * 解析注册表里的三个值。
 *
 * `ProxyServer` 可能是 `host:port`，也可能是 `http=host:port;https=host:port`；
 * 后者优先取 https，没有就取 http，再退回单值。
 */
export function parseRegistryProxy(enable, server, override) {
  if (!/^(0x)?1$/i.test(String(enable).trim())) return null;
  const entries = String(server)
    .split(';')
    .map(part => part.trim())
    .filter(part => part !== '');
  const byScheme = new Map();
  for (const entry of entries) {
    const at = entry.indexOf('=');
    if (at < 0) {
      byScheme.set('*', entry);
      continue;
    }
    byScheme.set(entry.slice(0, at).trim().toLowerCase(), entry.slice(at + 1).trim());
  }
  const raw = byScheme.get('https') ?? byScheme.get('*') ?? byScheme.get('http');
  const proxyRules = normalizeProxyUrl(raw ?? '');
  if (proxyRules === null) return null;
  const bypass = String(override ?? '').trim();
  return { source: 'windows', proxyRules, proxyBypassRules: bypass === '' ? LOCAL_BYPASS : bypass };
}

/** 读取当前用户的 Internet Settings；读不到返回 null。 */
export async function readWindowsProxy() {
  if (process.platform !== 'win32') return null;
  let stdout;
  try {
    const result = await execFileAsync(
      'reg.exe',
      ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'],
      { windowsHide: true, timeout: 5000 }
    );
    stdout = result.stdout;
  } catch {
    return null;
  }
  const read = (name, type) => {
    const match = new RegExp(`^\\s*${name}\\s+${type}\\s+(.*)$`, 'm').exec(stdout);
    return match === null ? '' : match[1].trim();
  };
  return {
    enable: read('ProxyEnable', 'REG_DWORD'),
    server: read('ProxyServer', 'REG_SZ'),
    override: read('ProxyOverride', 'REG_SZ')
  };
}

/** 最终线路：环境变量 → Windows 系统代理 → null（直连）。 */
export async function resolveProxy(env = process.env) {
  const fromEnv = readEnvProxy(env);
  if (fromEnv !== null) return fromEnv;
  const registry = await readWindowsProxy();
  if (registry === null) return null;
  return parseRegistryProxy(registry.enable, registry.server, registry.override);
}

/** 把线路设置到会话；没有配置时保持直连并返回结果。 */
export async function applyProxy(session, env = process.env) {
  const policy = await resolveProxy(env);
  if (policy === null) return { applied: false, source: 'direct' };
  await session.setProxy({
    mode: 'fixed_servers',
    proxyRules: policy.proxyRules,
    proxyBypassRules: policy.proxyBypassRules
  });
  return { applied: true, source: policy.source, proxyRules: policy.proxyRules };
}
