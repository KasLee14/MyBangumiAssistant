/**
 * Prettier 配置
 *
 * 职责：全仓库代码与配置的统一格式，含 import 排序。
 * 边界：文档与产物由 .prettierignore 排除；格式检查在 check 链与 CI 里跑。
 */
const config = {
  printWidth: 100,
  tabWidth: 2,
  singleQuote: true,
  semi: true,
  trailingComma: 'none',
  arrowParens: 'avoid',
  endOfLine: 'lf',
  plugins: ['@ianvs/prettier-plugin-sort-imports'],
  importOrder: ['<BUILTIN_MODULES>', '', '<THIRD_PARTY_MODULES>', '', '^@bgm/', '', '^[.]'],
  importOrderCaseSensitive: false
};

export default config;
