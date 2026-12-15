/**
 * 基线审阅服务
 *
 * 职责：托管审阅页，并按 config.json 把最近一次执行写成基线。
 * 边界：只监听回环地址；只批准配置里登记且可批准的用例。
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** 页面与配置所在目录 */
const PAGE_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)));
/** 仓库根：页面在 artifacts/<场景>/ 下 */
const REPO_ROOT = resolve(PAGE_DIR, '..', '..');
/** 执行产物根 */
const RUN_ROOT = join(REPO_ROOT, 'runtime', 'visual');
/** 端口 */
const PORT = Number(process.env.BGM_REVIEW_PORT ?? 4399);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

/** 每次请求都重新读配置，改配置不用重启 */
function readConfig() {
  const file = join(PAGE_DIR, 'config.json');
  if (!existsSync(file)) throw new Error('找不到 config.json');
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** 基线目录：按平台与组件分 */
function baselineRoot(config) {
  if (process.env.BGM_REVIEW_BASELINE_ROOT) return resolve(process.env.BGM_REVIEW_BASELINE_ROOT);
  return join(REPO_ROOT, 'web', 'visual', 'baselines', process.platform, config.component);
}

/** 配置里的用例表 */
function caseEntries(config) {
  return Object.values(config.cases ?? {}).filter(item => typeof item?.caseId === 'string');
}

/** 一条用例最近一次执行 */
function latestRun(caseId) {
  if (!existsSync(RUN_ROOT)) return null;
  let best = null;
  for (const name of readdirSync(RUN_ROOT)) {
    const dir = join(RUN_ROOT, name);
    const metaPath = join(dir, 'meta.json');
    if (!existsSync(metaPath)) continue;
    let meta;
    try {
      meta = JSON.parse(readFileSync(metaPath, 'utf8'));
    } catch {
      continue;
    }
    if (meta.caseId !== caseId) continue;
    if (best !== null && name <= best.runId) continue;
    best = { runId: name, meta, dir, at: statSync(metaPath).mtime.toISOString() };
  }
  return best;
}

/** 一条用例的公开状态 */
function stateOf(config, item) {
  const target = join(baselineRoot(config), `${item.caseId}.png`);
  const latest = latestRun(item.caseId);
  const baselined = existsSync(target);
  return {
    caseId: item.caseId,
    baselined,
    baselineAt: baselined ? statSync(target).mtime.toISOString() : null,
    latest:
      latest === null
        ? null
        : {
            runId: latest.runId,
            at: latest.at,
            status: latest.meta.status,
            actual: existsSync(join(latest.dir, 'actual.png'))
          }
  };
}

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    let text = '';
    req.setEncoding('utf8');
    req.on('data', chunk => {
      text += chunk;
      if (text.length > 1024 * 1024) reject(new Error('请求体过大'));
    });
    req.on('end', () => {
      try {
        resolveBody(text === '' ? {} : JSON.parse(text));
      } catch {
        reject(new Error('请求体不是 JSON'));
      }
    });
    req.on('error', reject);
  });
}

function json(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(text),
    'cache-control': 'no-store'
  });
  res.end(text);
}

function serveStatic(res, pathname) {
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
  const target = resolve(PAGE_DIR, relative);
  if (!target.startsWith(`${PAGE_DIR}${sep}`)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  if (!existsSync(target) || !statSync(target).isFile()) {
    res.writeHead(404).end('not found');
    return;
  }
  const type = MIME[extname(target)] ?? 'application/octet-stream';
  const body = readFileSync(target);
  res.writeHead(200, {
    'content-type': type,
    'content-length': body.length,
    'cache-control': 'no-store'
  });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  let config;
  try {
    config = readConfig();
  } catch (error) {
    json(res, 500, { ok: false, message: error.message });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/state') {
    json(res, 200, { cases: caseEntries(config).map(item => stateOf(config, item)) });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/approve') {
    let body;
    try {
      body = await readBody(req);
    } catch (error) {
      json(res, 400, { ok: false, message: error.message });
      return;
    }
    const caseId = typeof body.caseId === 'string' ? body.caseId : '';
    const entries = caseEntries(config);
    const item = entries.find(candidate => candidate.caseId === caseId);
    if (item === undefined) {
      json(res, 400, { ok: false, message: '未知用例' });
      return;
    }
    if (item.pass === true) {
      json(res, 400, { ok: false, message: '这条用例不参与基线批准' });
      return;
    }
    const latest = latestRun(caseId);
    if (latest === null) {
      json(res, 404, { ok: false, message: '还没有这条用例的执行记录，先跑一次视觉回归' });
      return;
    }
    const actual = join(latest.dir, 'actual.png');
    if (!existsSync(actual)) {
      json(res, 404, { ok: false, message: '最近一次执行没有截图' });
      return;
    }
    if (latest.meta.status === 'error') {
      json(res, 400, { ok: false, message: '最近一次执行失败，不能当基线' });
      return;
    }
    const target = join(baselineRoot(config), `${caseId}.png`);
    if (body.dry === true) {
      json(res, 200, { ok: true, dry: true, caseId, runId: latest.runId, target });
      return;
    }
    mkdirSync(baselineRoot(config), { recursive: true });
    copyFileSync(actual, target);
    console.log(`approve ${caseId} <- ${latest.runId}`);
    json(res, 200, {
      ok: true,
      caseId,
      runId: latest.runId,
      target,
      ...stateOf(config, item)
    });
    return;
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    serveStatic(res, url.pathname);
    return;
  }

  res.writeHead(405).end('method not allowed');
});

server.listen(PORT, '127.0.0.1', () => {
  try {
    const config = readConfig();
    console.log(`审阅页：http://127.0.0.1:${PORT}/`);
    console.log(`基线目录：${baselineRoot(config)}`);
  } catch (error) {
    console.error(error.message);
  }
});
