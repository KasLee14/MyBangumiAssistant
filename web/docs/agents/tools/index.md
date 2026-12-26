# tools：构建期与检查期脚本

## 功能介绍

`web/tools/` 是 `web/` 这个 **workspace 成员**自己的构建期 / 检查期脚本目录：构建期 `.mjs`，不参与打包。`check-comments.mjs` 挂在 `web/package.json` 的 `scripts` 上（`npm run check:comments`）；`parse-view-schemas.mjs` 由 `web/vite.config.ts` 直接 import，作构建期插件；`template-case-candidates.mjs` 是手动命令行（`node tools/template-case-candidates.mjs <模板 id>`）。依赖与锁文件由仓库根统一管理，本目录不自带 `package.json`。

它管的是编译器管不了的事：**注释风格、检查链的编排**（`npm run check` 的串行顺序）与**模板参数的构建期 schema**。脚本只读源码，不写盘（`template-case-candidates.mjs` 只打印候选）。

`web/` 的配置分散在三处，不在本目录：`vite.config.ts`（打包）、`eslint.config.js`（语法层规则）、`tsconfig.json`（类型）。

## 索引

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `check-comments.mjs` | 注释风格门禁：TS/TSX 的文件头为四行固定块（标题 / 空行 / `职责：` / `边界：`，标题 ≤20 字、两行正文各 ≤40 字）且在所有 import 之前，类型字段与函数/常量各一行 `/** */`（≤20 / ≤30 字）；CSS 每条规则上方恰好一行 `/* */`、其余位置零注释（`@media` / `@supports` / `@keyframes` 与关键帧步骤不算规则） | `web/tools/check-comments.mjs` | 写注释、`check:comments` 报红、改注释规范 |
| `parse-view-schemas.mjs` | 工作台类型发现入口，使用 `@noir/test-workbench-schema` 的通用解析器扫描模板 `types.ts` 的 `*TemplateProps` 与 contract 的 `ToolResultMap`，供 Vite 插件生成虚拟模块；另解析 `template-cases.ts` 的用例键，供回归审计校验视觉登记是否失效 | `web/tools/parse-view-schemas.mjs` | 改类型映射、解析范围或新增模板 |
| `template-case-candidates.mjs` | 模板用例候选枚举：按字段名生成合法候选值并打印，供人工挑选用例 | `web/tools/template-case-candidates.mjs` | 补模板用例、批量看候选值 |

## 应用图标

浏览器标签页图标由仓库根的 `tools/build-icon.mjs` 生成。替换方形母版 `assets/icon/app-icon.png` 后，在仓库根运行 `npm run build:icon`，同步更新 `web/index.html` 引用的 `web/public/favicon.png`、开屏与标题共用的 256px `web/public/app-icon.png` 和桌面端的 `assets/icon/app-icon.ico`。圆角由构建脚本统一裁切。

## 检查链

`npm run check` 的六步串行、每步覆盖什么、失败怎么修，逐篇写在 [checks](../checks/index.md)——本目录不重复那份清单，只说明脚本自身的职责。

`check-comments.mjs` 只读不写，没有写盘模式。

## 规则

### 单一真相源

**1. 检查脚本只读，没有写盘模式。**

- **规则**：`check-comments.mjs` 只检查不修改源码；它报红时由人改注释，不提供自动修复入口。
- **为什么**：注释写什么、写在哪，需要读上下文；自动改写只会把措辞变成模板。
- **后果**：给了写盘模式后，注释会被脚本统一成无信息的一行，规范还在、意思没了。

### 改动联动

**2. 脚本的参数、覆盖范围与本文同改。**

- **规则**：改 `web/tools/check-comments.mjs` 的参数、排除规则或覆盖范围时，本文件与 [../checks/check-comments.md](../checks/check-comments.md) 一起改。
- **为什么**：`web/tools/` 只在本篇集中说明，它落伍就没有第二处能纠正，而脚本本身不会报错。
- **后果**：下一个人按旧说明判断「哪类注释会红」，实际判法与文档分叉。
