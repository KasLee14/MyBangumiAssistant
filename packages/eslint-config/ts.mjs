/**
 * TS 类型感知配置
 *
 * 职责：在基础规则上叠加 recommendedTypeChecked 与 stylisticTypeChecked。
 * 边界：需要包根有 tsconfig 覆盖被 lint 的文件；projectService 按 cwd 找 tsconfig。
 */
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import tseslint from 'typescript-eslint';

import base from './base.mjs';

export default [
  ...base,
  ...tseslint.configs.recommendedTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: process.cwd()
      }
    }
  },
  eslintConfigPrettier
];
