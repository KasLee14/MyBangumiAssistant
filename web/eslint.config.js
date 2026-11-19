import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/**
 * 前端 lint 配置（flat config）。
 *
 * 取「基础集」：不接 TypeScript 的类型信息（不配 `parserOptions.project`），所以只跑语法层
 * 规则，秒级完成。代价是抓不到浮动 Promise 那一类——那类交给 tsc 与人工评审。
 *
 * 刻意不开 `@typescript-eslint/no-unused-vars`：`tsconfig` 的 `noUnusedLocals` /
 * `noUnusedParameters` 已经报了同一件事，两条都开只会让同一条问题红两次。
 *
 * 风格类（注释质量、命名、行数）不在这里——它们需要读上下文，交给 reviewer（见
 * `.agents/skills/frontend-gate/rules/review-checklist.md`）。
 */

/** 插件版本之间配置入口名有差异，逐级回落，避免升级后整份配置失效。 */
const hooksRules = (reactHooks.configs['recommended-latest'] ?? reactHooks.configs.recommended).rules;
const a11yRules = jsxA11y.flatConfigs?.recommended?.rules ?? jsxA11y.configs.recommended.rules;

/**
 * 内联样式的判定口径（B4 定稿的落地形式）。
 *
 * 禁的是**把静态样式值写在 JSX 里**——颜色、尺寸、对齐、间距，那些该用类名 + `--bgm-*` /
 * `--app-*` 令牌表达，否则「改主题」这件事会散落在组件里。允许的只有两种：
 *
 * 1. **只写 CSS 自定义属性**（`style={{ '--content-bar': ratio }}`）：值的来源是数据（进度、
 *    柱高、比例），具体怎么用仍由 CSS 决定——这正是令牌层要的形态；
 * 2. **整份样式对象来自计算**（变量 / 调用 / 条件表达式，例如浮层的 `left/top`）：位置只能由
 *    JS 量出来，没有 CSS 可依据。
 *
 * 因此选择器写成「对象字面量里第一个键不是 `--*`」才算违规：`style={{}}` 与
 * `style={{ color: 'red' }}` 都会红（这也是验收里那两条「故意写内联样式能红」的判据）。
 */
const INLINE_STYLE_ALLOWED = [
  "[value.expression.type='Identifier']",
  "[value.expression.type='CallExpression']",
  "[value.expression.type='ConditionalExpression']",
  "[value.expression.type='MemberExpression']",
  // `'--x'` 是字符串字面量键（`key.value`）；不加引号的键是标识符（`key.name`），两种都认。
  '[value.expression.properties.0.key.value=/^--/]',
  '[value.expression.properties.0.key.name=/^--/]',
  // `style={{ '--x': … } as CSSProperties}`：TS 的 `as` 断言把对象包在 `expression` 里。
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
      /**
       * 漏依赖必须是**红**的。插件默认给的是 warning，而 warning 在本地与 CI 里都没有人会看
       * ——这条规则的全部价值就是拦住人，降一级就等于没有。
       */
      'react-hooks/exhaustive-deps': 'error',
      /** 未使用变量交给 tsc，见文件头。 */
      '@typescript-eslint/no-unused-vars': 'off',
      /**
       * 弹层打开时把焦点放到第一个输入框是**正确**的无障碍行为；这条规则针对的是页面加载时
       * 抢焦点的那种用法，两种场景它分不开。项目里 `autoFocus` 只出现在两个弹窗的输入框上。
       */
      'jsx-a11y/no-autofocus': 'off',
      /** 内联样式的口径见上方 `INLINE_STYLE_ALLOWED`。 */
      'no-restricted-syntax': ['error', {
        selector: `JSXAttribute[name.name='style']${INLINE_STYLE_ALLOWED}`,
        message: '内联 style 只允许传 CSS 自定义属性（--x）或整份计算出来的样式对象：具体样式值写在 CSS 里并消费 --bgm-* / --app-* 令牌。',
      }],
    },
  },
  {
    /**
     * `components/motion/vendor/` 是 react-bits 的**上游原文**（逐字拷入，只做了类型化）。
     *
     * 它们的实现方式就是「内联样式 + 直接挂事件」：动画参数（位移、渐变、光斑角度）由 props
     * 现算，硬改成 CSS 变量等于重写这些组件，而它们的价值恰恰是「不要改」。因此这一目录不参与
     * 内联样式与 a11y/hooks 的判定——**这不是给业务代码开口子**：业务代码一个都不放过。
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
