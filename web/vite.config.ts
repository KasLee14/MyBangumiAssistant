import { resolve } from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

import { parseResultSchemas, parseTemplateSchemas } from './tools/parse-view-schemas.mjs';

/**
 * 前端构建配置。
 *
 * 依赖都装在 web/node_modules，所以不需要 alias；产物输出到 web/dist，由宿主按相对路径读取。
 */
const here = import.meta.dirname;

/** 宿主 Web 终端地址；dev server 把 /api 反代到这里，可用环境变量改端口。 */
const hostPort = Number(process.env.BGM_WEB_PORT ?? 8787);
const hostOrigin = `http://127.0.0.1:${Number.isSafeInteger(hostPort) && hostPort > 0 ? hostPort : 8787}`;
/** 宿主每次启动都换一次性令牌；这里允许直接注入，省掉浏览器换 Cookie 的一步。 */
const hostToken = process.env.BGM_WEB_TOKEN;
/** dev server 自己的端口；仓库根的 `dev.mjs` 会按可用性选好后经环境变量传进来。 */
const webPort = Number(process.env.BGM_DEV_PORT ?? 5173);

/** 把接口解析成 schema 虚拟模块 */
function schemaPlugin(
  name: string,
  id: string,
  parse: () => unknown,
  matches: (file: string) => boolean
): Plugin {
  const resolved = `\0${id}`;
  let cached: string | null = null;
  return {
    name,
    resolveId(candidate) {
      return candidate === id ? resolved : null;
    },
    load(candidate) {
      if (candidate !== resolved) return null;
      cached ??= `export default ${JSON.stringify(parse())}`;
      return cached;
    },
    handleHotUpdate(context) {
      if (!matches(context.file)) return;
      cached = null;
      const module = context.server.moduleGraph.getModuleById(resolved);
      if (module !== undefined) context.server.moduleGraph.invalidateModule(module);
      context.server.ws.send({ type: 'full-reload' });
      return [];
    }
  };
}

export default defineConfig({
  /** 本地发布包更新时直接读取模块，避免沿用旧的组件导出。 */
  optimizeDeps: { exclude: ['@noir/ui'], include: ['@noir/ui > lucide-react'] },
  plugins: [
    react(),
    schemaPlugin(
      'template-schemas',
      'virtual:template-schemas',
      parseTemplateSchemas,
      file => file.endsWith('types.ts') && file.includes('template-cards')
    ),
    schemaPlugin(
      'result-schemas',
      'virtual:result-schemas',
      parseResultSchemas,
      file => file.endsWith('.ts') && file.replaceAll('\\', '/').includes('packages/contract')
    )
  ],
  /** 必须是绝对路径：相对资源在 History 路由的非根地址下会解析成 /lab/assets 而 404。 */
  base: '/',
  server: {
    host: '127.0.0.1',
    port: Number.isSafeInteger(webPort) && webPort > 0 && webPort <= 65535 ? webPort : 5173,
    strictPort: false,
    watch: {
      // 原子写会建隐藏的 .*.tmpdir 临时目录；chokidar 监听它们会 EBUSY 并让 dev server 退出。
      ignored: ['**/.*.tmpdir', '**/.*.tmpdir/**', '**/*.tmp']
    },
    proxy: {
      '/api': {
        target: hostOrigin,
        changeOrigin: true,
        ...(hostToken ? { headers: { 'x-bgm-token': hostToken } } : {})
      }
    }
  },
  build: {
    outDir: resolve(here, 'dist'),
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1200
  }
});
