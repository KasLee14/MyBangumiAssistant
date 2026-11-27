# lint：ESLint 语法层检查

> 覆盖 `web/eslint.config.js` ｜ 核对 2026-11-26

## 功能介绍

检查链第 1 步。ESLint 9 的 flat config，属于 `web/` 自己的 npm 项目；只接**语法层**规则，不配 `parserOptions.project`、不建 Program，因此秒级完成。类型层面的问题一律交给第 2 步的 `tsc`，两边不重复。

配置本身在 `web/eslint.config.js`，调用入口是 `web/package.json` 的 `lint` 脚本。

## 命令

```bash
npm run lint      # 在 web/ 下；实际执行 eslint src
npx eslint src    # 等价，绕开 npm 脚本
```

## 覆盖范围

- 只跑 `web/src`。`web/tools/*.mjs`、`web/vite.config.ts`、`web/eslint.config.js` 不在内，改它们只能靠人读。
- 忽略：`node_modules/**`、`dist/**`、`web/src/components/content/content-cards.generated.json`（生成物，不许手改也不该被 lint）。
- 只对 `**/*.{ts,tsx}` 挂插件规则；`js.configs.recommended` 对全部文件生效。

## 判什么

| 来源 | 规则 | 说明 |
|---|---|---|
| `@eslint/js` recommended | 通用语法规则 | 未声明变量、不可达代码这类 |
| `typescript-eslint` recommended | TS 语法规则 | `no-unused-vars` 关掉，交给 `tsc` 的 `noUnusedLocals` / `noUnusedParameters` |
| `eslint-plugin-react-hooks` | hooks 规则全集 | 配置入口取 `recommended-latest`，取不到回落 `recommended`，避免插件升级后整份配置失效 |
| `eslint-plugin-react-hooks` | `exhaustive-deps` | 从插件的 warning 提到 **error**——漏依赖没人会看 |
| `eslint-plugin-jsx-a11y` | 可访问性规则全集 | `no-autofocus` 关掉：它分不清「页面加载抢焦点」与「弹窗打开自动聚焦」 |
| 自有 `no-restricted-syntax` | 禁静态内联样式 | 见下 |

## 内联样式口径

`style` 只允许两种写法，其余一律 error：

1. 只写 CSS 自定义属性，第一个键以 `--` 开头：`style={{ '--content-bar': ratio }}`。
2. 整份样式对象来自计算：值本身是变量、调用、条件表达式或成员访问。

用 `as CSSProperties` 包住的按同样口径判定——`as` 只是把对象又包了一层。

写成 `style={{}}` 或 `style={{ color: 'red' }}` 都会红。报错文案会指出具体样式值该写在 CSS 里，并消费 `--bgm-*` / `--app-*` 令牌。

## 失败与修复

- 输出是 ESLint 的默认格式：`文件:行:列  rule 名  说明`。
- 修法按规则来：hooks 漏依赖就补依赖或改用 ref；a11y 就补 `aria-*` 与语义标签；内联样式就把值搬进 CSS 并改成自定义属性。
- 只有「规则本身判得不对」才写 `eslint-disable-next-line <规则> -- 理由`；`web/src` 里现有三处，都是带着理由的单行指令。

## 边界

- 不查类型：`strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes` 全靠 `tsc`。
- 不查注释：注释位置与字数由第 5 步的 [check-comments](check-comments.md) 管。
- 不查运行时与渲染：没有测试运行器。
- 配置改动没有护栏：`web/eslint.config.js` 自己不被 lint，也没有类型检查。
