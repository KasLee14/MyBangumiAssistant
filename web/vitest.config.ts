import { defineConfig } from 'vitest/config';

/**
 * 业务层断言运行器
 *
 * 职责：在 Node 里跑业务组件的投影断言，不起浏览器。
 * 边界：只覆盖 src 下的 *.test.ts(x)，不碰视觉回归。
 */
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node'
  }
});
