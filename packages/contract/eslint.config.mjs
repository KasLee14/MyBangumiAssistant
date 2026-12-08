/**
 * 契约包的 ESLint 入口
 *
 * 职责：使用共享的 Node 配置，并把类型感知的根固定在本包。
 * 边界：规则在 packages/eslint-config，本文件只做装配。
 */
import node from '@bgm/eslint-config/node';

export default [
  ...node,
  {
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: import.meta.dirname
      }
    }
  }
];
