/**
 * Web 配置
 *
 * 职责：TS 类型感知 + React Hooks + JSX 可访问性 + 浏览器全局，外加内联样式禁令。
 * 边界：只服务 web 包；hooks 与 a11y 的预设入口带版本回落。
 */
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

import ts from './ts.mjs';

/** 插件版本之间配置入口名有差异，逐级回落，避免升级后整份配置失效 */
const hooks = reactHooks.configs['recommended-latest'] ?? reactHooks.configs.recommended;
const a11y = jsxA11y.flatConfigs?.recommended ?? jsxA11y.configs.recommended;

/** 内联样式的判定口径：只允许 CSS 自定义属性或整份计算出来的样式对象 */
const INLINE_STYLE_ALLOWED = [
  "[value.expression.type='Identifier']",
  "[value.expression.type='CallExpression']",
  "[value.expression.type='ConditionalExpression']",
  "[value.expression.type='LogicalExpression']",
  "[value.expression.type='MemberExpression']",
  '[value.expression.properties.0.key.value=/^--/]',
  '[value.expression.properties.0.key.name=/^--/]',
  '[value.expression.expression.properties.0.key.value=/^--/]',
  '[value.expression.expression.properties.0.key.name=/^--/]'
]
  .map(allowed => `:not(${allowed})`)
  .join('');

export default [
  ...ts,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    languageOptions: {
      globals: { ...globals.browser }
    },
    rules: {
      ...hooks.rules,
      ...a11y.rules,
      /** 漏依赖必须是红：插件默认给 warning，没人会看 */
      'react-hooks/exhaustive-deps': 'error',
      /** web 的 tsconfig 开了 noUnusedLocals / noUnusedParameters，这里交给 tsc */
      '@typescript-eslint/no-unused-vars': 'off',
      /** React 事件处理器不依赖 this；把方法当回调传递是常态，这条在组件里基本是误报 */
      '@typescript-eslint/unbound-method': 'off',
      /** 只针对页面加载时抢焦点；弹窗打开时自动聚焦是正确行为，两者这条规则分不开 */
      'jsx-a11y/no-autofocus': 'off',
      'no-restricted-syntax': [
        'error',
        {
          selector: `JSXAttribute[name.name='style']${INLINE_STYLE_ALLOWED}`,
          message:
            '内联 style 只允许传 CSS 自定义属性（--x）或整份计算出来的样式对象：具体样式值写在 CSS 里并消费 --bgm-* / --app-* 令牌。'
        }
      ]
    }
  },
  eslintConfigPrettier
];
