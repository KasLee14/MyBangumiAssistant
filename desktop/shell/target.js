/**
 * 启动地址解析
 *
 * 职责：从命令行与环境变量取地址，只放行本机回环 http。
 * 边界：不创建窗口、不加载页面；纯函数，无副作用。
 */
/** 只接受回环地址：壳不把任意远程页面当成本机应用界面。 */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** 解析启动地址：`--url` 优先，其次环境变量 BGM_APP_URL。 */
export function readTarget(argv, env) {
  const index = argv.indexOf('--url');
  const raw = index >= 0 ? argv[index + 1] : env.BGM_APP_URL;
  if (raw === undefined || raw === '')
    throw new Error('缺少启动地址：用 --url <地址> 或环境变量 BGM_APP_URL 指定。');
  const url = new URL(raw);
  if (url.protocol !== 'http:' || !LOOPBACK_HOSTS.has(url.hostname))
    throw new Error(`只接受本机回环地址，收到：${raw}`);
  return url.href;
}
