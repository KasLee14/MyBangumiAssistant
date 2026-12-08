# format：Prettier 格式化

> 覆盖 `prettier.config.mjs` ｜ 核对 2026-12-08

## 功能介绍

检查链第 6 步，也是 `npm run format` 的执行体。Prettier 负责缩进、引号、分号、换行与 import 排序；语义检查仍归 ESLint 与 `tsc`，三类工具不互相替代。

## 命令

```bash
npm run format          # 仓库根：按 .prettierignore 全量写盘
npm run format:check    # 仓库根：只检查，不修改
npx prettier --write .  # 等价于 format
npx prettier --check src  # 在包目录内只查某个范围
```

## 配置

`prettier.config.mjs` 的关键项：

| 项 | 值 | 说明 |
|---|---|---|
| `printWidth` | 100 | 折行阈值 |
| `tabWidth` | 2 | 与现有代码一致 |
| `singleQuote` | true | TS/JS 单引号 |
| `semi` | true | 保留分号 |
| `trailingComma` | none | 不新增尾逗号，减少首次格式化 diff |
| `arrowParens` | avoid | 单参数箭头不加括号，贴近现有代码 |
| `endOfLine` | lf | 与 `.gitattributes` 的 `eol=lf` 一致 |
| `importOrder` | builtin → 第三方 → `@bgm/` → 相对 | `@ianvs/prettier-plugin-sort-imports` |

## 范围

- 格式化：四个包的源码、脚本、配置（`web/src`、`bangumi/src`、`packages/contract/src`、`desktop`、根 `tools/` 与根配置文件）。
- 不格式化：`web/docs/`、`bangumi/docs/`、`artifacts/`、`interview/`、`web/visual/`、`package-lock.json`、产物目录。
- `.prettierignore` 只有根一份；不要在子目录再建，Prettier 只读第一个找到的 ignore 文件。

## 与 ESLint 的分工

- Prettier 管格式，ESLint 管语义与写法；`eslint-config-prettier` 放在每个 ESLint 入口的最后，关掉冲突规则。
- 不引入 `eslint-plugin-prettier`：格式化在独立命令里跑，红点不进入编辑器日常。
- 注释的**文本内容与位置规则**仍由 [check-comments](check-comments.md) 管；Prettier 只调整缩进与空行。
- pre-commit 只跑 `format:check`，不修改文件：暂存文件很多时，`prettier --write {staged_files}` 会超 Windows 命令行长度；自动写盘由 `npm run format` 显式触发。

## 失败与修复

- `format:check` 输出 `[warn] <文件>`，表示该文件与 Prettier 结果不一致。
- 修法：`npm run format` 或 `npx prettier --write <文件>`，然后重跑 `npm run check`。
- 需要保留原样的片段用 `prettier-ignore` 注释包住，不要靠手工调格式绕过。

## 边界

- 不判断代码对错，也不查类型；格式通过不等于能编译。
- Markdown 不在范围内：42 份知识库文档的段落与表格保持原样。
- 与 `check-comments` 有交集但判据不同：Prettier 不改变注释文本，`check-comments` 不检查缩进。
