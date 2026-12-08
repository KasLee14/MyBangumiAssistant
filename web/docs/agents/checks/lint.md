# lint：ESLint 检查

> 覆盖 `packages/eslint-config/` ｜ 核对 2026-12-08

## 功能介绍

检查链第 1 步。配置集中在仓库根的 `packages/eslint-config/`，由 web、bangumi、contract、desktop 四个包共用；各包的 `eslint.config.*` 只做装配，不写规则。

web、bangumi、contract 走 TS 类型感知（`recommendedTypeChecked` + `stylisticTypeChecked`），web 再叠加 React Hooks、jsx-a11y 与内联样式禁令；desktop 是纯 JS，只接基础规则与 Node 全局。

## 命令

```bash
npm run lint                     # 仓库根：四包依次跑
npm run lint --workspace web     # 只跑 web
npm run lint --workspace bangumi
npm run lint --workspace @bgm/contract
npm run lint --workspace desktop
npx eslint src                   # 在包目录内绕开 npm
```

## 覆盖范围

- web / bangumi / contract 跑 `eslint src`；desktop 跑 `eslint .`。
- 忽略：`node_modules/**`、`dist/**`、`dist-package/**`。
- 配置文件自身不在 lint 内：改 `packages/eslint-config/*.mjs` 只能靠人读与 `npm run check` 的其余步骤。

## 判什么

| 来源 | 规则 | 说明 |
|---|---|---|
| `@eslint/js` recommended | 通用语法规则 | 未声明变量、不可达代码这类 |
| `typescript-eslint` recommendedTypeChecked | TS 类型感知规则 | 未处理 Promise、any 泄漏、误用 async 处理器 |
| `typescript-eslint` stylisticTypeChecked | 写法偏好 | 数组类型、类型导入、空接口等 |
| `eslint-plugin-react-hooks` | hooks 规则全集 | `exhaustive-deps` 提到 error |
| `eslint-plugin-jsx-a11y` | 可访问性规则全集 | `no-autofocus` 关掉 |
| 自有 `no-restricted-syntax` | 禁静态内联样式 | 见下 |
| `eslint-config-prettier` | 关闭与 Prettier 冲突的规则 | 每个入口放最后 |

node 端额外关掉三条，理由写在 `packages/eslint-config/node.mjs`：`require-await`（接口方法保持 async 签名）、`no-unsafe-enum-comparison`（字符串枚举与事件字面量比较）、`prefer-nullish-coalescing`（宿主以空串 / 0 作为回落条件是刻意语义）。

## 内联样式口径

`style` 只允许两种写法，其余一律 error：

1. 只写 CSS 自定义属性，第一个键以 `--` 开头：`style={{ '--content-bar': ratio }}`。
2. 整份样式对象来自计算：值本身是变量、调用、条件表达式、逻辑表达式或成员访问。

用 `as CSSProperties` 包住的按同样口径判定——`as` 只是把对象又包了一层。

写成 `style={{}}` 或 `style={{ color: 'red' }}` 都会红。报错文案会指出具体样式值该写在 CSS 里，并消费 `--bgm-*` / `--app-*` 令牌。

## 失败与修复

- 输出是 ESLint 的默认格式：`文件:行:列  rule 名  说明`。
- 修法按规则来：hooks 漏依赖就补依赖或改用 ref；a11y 就补 `aria-*` 与语义标签；内联样式就把值搬进 CSS 并改成自定义属性；类型感知规则报错先看实际类型，再决定补 `await`、收窄类型或改调用方式。
- 只有「规则本身判得不对」才写 `eslint-disable-next-line <规则> -- 理由`，必须是带理由的单行指令。

## 已决策的降级

整包类型感知首次落地时，以下规则在对应入口关掉，理由是项目语义而不是误报；复审时先看这几条：

| 入口 | 规则 | 理由 |
|---|---|---|
| node | `require-await` | 接口方法保持 async 签名、内部同步完成 |
| node | `no-unsafe-enum-comparison` | 字符串枚举与 Pi 的事件字面量联合比较 |
| node | `prefer-nullish-coalescing` | 空串 / 0 是刻意的回落条件 |
| web | `unbound-method` | React 事件处理器不依赖 `this` |

## 边界

- 类型感知依赖各包 tsconfig 覆盖 `src`；desktop 是纯 JS，不开类型感知。
- 不查注释：注释位置与字数由第 5 步的 [check-comments](check-comments.md) 管。
- 不查运行时与渲染：没有测试运行器。
- 配置改动没有护栏：`packages/eslint-config/*.mjs` 自己不被 lint，也没有类型检查。
