import { defineConfig } from 'vitest/config';

/**
 * vitest 配置。
 *
 * 默认 node 环境：绝大多数用例是纯函数与 `renderToStaticMarkup`，不需要 DOM。
 * 少数交互用例在文件头用 `// @vitest-environment jsdom` 单独声明——比按 glob 切环境
 * 更直白，也不会把纯函数测试一起拖进 DOM。
 *
 * 宿主集成用例（`src/gate/host.test.ts`）不放进来：它要起进程与真实端口，
 * 由 `npm run test:host` 单独跑，`check:full` 里排在 `build` 之后。
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    globals: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
    server: {
      deps: {
        /**
         * `bangumi/dist/src/**` 交给 node 直接加载，不走 vite 的转换管线。
         *
         * 它是**构建产物**（一堆 `.js`），vite 逐个转换只为了再交回 node 跑一遍：实测这一项
         * 让宿主用例的收集时间从 30 秒级掉到 1 秒级。同一条理由也适用于 `pi` 的产物。
         */
        external: [
          /bangumi[\\/]dist[\\/]/,
          /node_modules[\\/]@earendil-works[\\/]/,
          // `@earendil-works/pi-*` 是指向 `pi/packages/*` 的 junction：vitest 会按**真实路径**
          // 判定，于是绕过了上面那条。两个包合计上千个模块，逐个转换要 20 秒以上。
          /pi[\\/]packages[\\/][^\\/]+[\\/]dist[\\/]/,
        ],
      },
    },
  },
});
