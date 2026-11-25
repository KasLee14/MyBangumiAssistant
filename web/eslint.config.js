import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/**
 * 前端 lint 配置（flat config）。
 *
 * 只接语法层规则（不配 parserOptions.project），秒级完成；类型层面的问题交给 tsc。
 * 注释质量、命名、行数不在 lint 里——它们需要读上下文。
 */

/** 插件版本之间配置入口名有差异，逐级回落，避免升级后整份配置失效。 */
const hooksRules = (reactHooks.configs['recommended-latest'] ?? reactHooks.configs.recommended).rules;
const a11yRules = jsxA11y.flatConfigs?.recommended?.rules ?? jsxA11y.configs.recommended.rules;

/**
 * 内联样式的判定口径：禁把静态样式值写在 JSX 里，只允许两种写法——
 * 1. 只写 CSS 自定义属性（`style={{ '--content-bar': ratio }}`，值来自数据）；
 * 2. 整份样式对象来自计算（变量 / 调用 / 条件表达式，如浮层的 `left/top`）。
 *
 * 因此「对象字面量第一个键不是 `--*`」才算违规：`style={{}}` 与 `style={{ color: 'red' }}` 都会红。
 */
const INLINE_STYLE_ALLOWED = [
  "[value.expression.type='Identifier']",
  "[value.expression.type='CallExpression']",
  "[value.expression.type='ConditionalExpression']",
  "[value.expression.type='MemberExpression']",
  // 带引号的键是字符串字面量（key.value），不带引号的是标识符（key.name），两种都认。
  '[value.expression.properties.0.key.value=/^--/]',
  '[value.expression.properties.0.key.name=/^--/]',
  // `style={{ '--x': … } as CSSProperties`：`as` 把对象包在 expression 里。
  '[value.expression.expression.properties.0.key.value=/^--/]',
  '[value.expression.expression.properties.0.key.name=/^--/]',
].map(allowed => `:not(${allowed})`).join('');

export default tseslint.config(
  { ignores: ['node_modules/**', 'dist/**', 'src/components/content/content-cards.generated.json'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    rules: {
      ...hooksRules,
      ...a11yRules,
      /** 漏依赖必须是红：插件默认给 warning，没人会看，降一级等于没有。 */
      'react-hooks/exhaustive-deps': 'error',
      /** 未使用变量交给 tsc。 */
      '@typescript-eslint/no-unused-vars': 'off',
      /** 只针对页面加载时抢焦点；弹窗打开时自动聚焦是正确行为，两者这条规则分不开。 */
      'jsx-a11y/no-autofocus': 'off',
      /** 内联样式口径见上方 `INLINE_STYLE_ALLOWED`。 */
      'no-restricted-syntax': ['error', {
        selector: `JSXAttribute[name.name='style']${INLINE_STYLE_ALLOWED}`,
        message: '内联 style 只允许传 CSS 自定义属性（--x）或整份计算出来的样式对象：具体样式值写在 CSS 里并消费 --bgm-* / --app-* 令牌。',
      }],
    },
  },
  {
    /**
     * `components/motion/vendor/` 是 react-bits 的上游原文（逐字拷入，只做了类型化）：
     * 内联样式与直接挂事件就是它们的实现方式，硬改成 CSS 变量等于重写。
     * 业务代码不享受这条豁免。
     */
    files: ['src/components/motion/vendor/**/*.tsx'],
    rules: {
      'no-restricted-syntax': 'off',
      'react-hooks/exhaustive-deps': 'off',
      'react-hooks/rules-of-hooks': 'off',
      'jsx-a11y/click-events-have-key-events': 'off',
      'jsx-a11y/no-noninteractive-element-interactions': 'off',
      'jsx-a11y/no-static-element-interactions': 'off',
      'jsx-a11y/no-noninteractive-tabindex': 'off',
      'jsx-a11y/no-redundant-roles': 'off',
    },
  },
);
