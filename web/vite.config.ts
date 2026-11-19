import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * 前端自己的构建配置。
 *
 * 依赖全部装在 `web/node_modules`（React、Redux、Router 等），所以**不再需要 alias**——
 * 早期 `web/` 寄生在 `bangumi/node_modules` 时，那些 alias 是把裸包名指到兄弟目录用的。
 *
 * `build.outDir` 仍然指向 `../bangumi/dist/web`：宿主的 `src/web/server.ts` 就是从这个
 * 目录托管静态资源，产物位置是两端契约，不能随配置搬家。
 */
const here = import.meta.dirname;

/** 宿主 Web 终端地址；dev server 把 /api 反代到这里，可用环境变量改端口。 */
const hostPort = Number(process.env.BGM_WEB_PORT ?? 8787);
const hostOrigin = `http://127.0.0.1:${Number.isSafeInteger(hostPort) && hostPort > 0 ? hostPort : 8787}`;
/** 宿主每次启动都换一次性令牌；这里允许直接注入，省掉浏览器换 Cookie 的一步。 */
const hostToken = process.env.BGM_WEB_TOKEN;
/** dev server 自己的端口；`bangumi/dev-web.mjs` 会按可用性选好后经环境变量传进来。 */
const webPort = Number(process.env.BGM_DEV_PORT ?? 5173);

export default defineConfig({
  plugins: [react()],
  /**
   * **必须是绝对路径 `/`**：资源引用是 `./assets/...` 时，History 路由的深链
   * （`/library/components/DataTable`）会把它解析成 `/library/components/assets/...`，
   * 静态托管方没有这个文件 → 404 → 整页白屏。
   */
  base: '/',
  server: {
    host: '127.0.0.1',
    port: Number.isSafeInteger(webPort) && webPort > 0 && webPort <= 65535 ? webPort : 5173,
    strictPort: false,
    proxy: {
      '/api': {
        target: hostOrigin,
        changeOrigin: true,
        ...(hostToken ? { headers: { 'x-bgm-token': hostToken } } : {}),
      },
    },
  },
  build: {
    outDir: resolve(here, '..', 'bangumi', 'dist', 'web'),
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
});
