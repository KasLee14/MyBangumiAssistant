# typecheck：类型检查

> 覆盖 `web/tsconfig.json` ｜ 核对 2026-11-26

## 功能介绍

检查链第 2 步。用 TypeScript 编译器做一次全量类型检查，不产出文件（`noEmit: true`）。这一步与 `lint` 的分工是「语法 vs 类型」：ESLint 不建 Program，所以凡是需要看类型才能判的问题——联合收窄、可选性、索引访问、未使用导出——都落在这里。

配置在 `web/tsconfig.json`，调用入口是 `web/package.json` 的 `typecheck` 脚本。

## 命令

```bash
npm run typecheck   # 在 web/ 下；实际执行 tsc --noEmit
```

## 覆盖范围

`include` 只有 `src/**/*.ts` 与 `src/**/*.tsx`：

- 不含 `web/tools/*.mjs`、`web/vite.config.ts`、`web/eslint.config.js`。
- 不含 `web/node_modules`（`skipLibCheck: true` 连声明文件内部的错误也不查）。
- 生成的 `content-cards.generated.json` 通过 `resolveJsonModule` 参与类型推导（被 `content/` 下的代码 import 时）。

## 关键开关

| 开关 | 作用 |
|---|---|
| `strict` | 全套严格模式，`any` 隐式化会被拦 |
| `noUncheckedIndexedAccess` | 索引访问结果可能为 `undefined`，逼调用方判空 |
| `exactOptionalPropertyTypes` | `?` 属性不接受显式 `undefined` |
| `noUnusedLocals` / `noUnusedParameters` | 未使用的局部变量与形参报错；这也是 ESLint 关掉 `no-unused-vars` 的原因 |
| `verbatimModuleSyntax` | 类型导入必须写成 `import type`，避免打包期被误当成值 |
| `moduleResolution: bundler` + `allowImportingTsExtensions` | 按打包器口径解析，允许带 `.ts` / `.tsx` 后缀 |
| `jsx: react-jsx` | 自动运行时，文件里不需要 `import React` |
| `types: ["node"]` | 只注入 Node 类型，不把浏览器的 `@types/*` 全塞进来 |

## 失败与修复

- 输出格式是 `文件(行,列): error TSxxxx: 说明`；`tsc` 会一次报全部错误，不因第一个错停下。
- 常见来源：漏改协议字段、把 `undefined` 传进非可选参数、索引访问未判空、改完删了引用但忘了删 import。
- 类型是编译期契约，不要在业务代码里用 `as` 或 `@ts-expect-error` 绕过；真要绕过必须在同一行写理由。

## 边界

- 只覆盖类型层：类型对不等于运行对，渲染与交互没有任何测试兜底。
- 不查 `.mjs`：`web/tools/` 三个脚本与仓库根的 `dev.mjs`、`bootstrap-pi.mjs` 都不在内。
- 不查风格：注释、内联样式分别由第 5 步与第 1 步管。
