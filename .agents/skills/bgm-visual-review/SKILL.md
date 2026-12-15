---
name: bgm-visual-review
description: 用户要为某个模板建立视觉基线审阅页、逐条批准截图基线时使用；按场景写 config.json 并启动本地批准服务。
---

# 基线审阅页

## 功能简述

用在给某个模板建“视觉基线审阅页”的时候：把接口字段、用例、示例值、断言、复核点和截图写进一份 `config.json`，页面与批准服务直接复用；用户逐条看图点「批准为基线」，服务把最近一次执行的截图写进基线目录。

## 硬约束

1. **只改配置**：页面（`review.html` / `review.css` / `review.js`）与服务（`approve-server.mjs`）是固定资产；新场景只写 `config.json`、放 `images/`。
2. **不自动批准**：只启动服务并给出地址，批准必须由用户逐条点击。
3. **身份对齐**：`caseId` 必须与宿主 `bangumi/src/utils/web/visual/cases.ts` 里的用例 ID 一致；`component` 必须与基线目录 `web/visual/baselines/<平台>/<component>/` 同名。
4. **截图来源**：`images/` 里的图只能来自该用例最近一次执行的 `actual.png`，不手工合成、不复用旧图。
5. **只监听回环**：服务绑定 `127.0.0.1`，端口默认 4399，可用 `BGM_REVIEW_PORT` 改。

## 流程

### 一 · 收输入

**做什么**：确认模板 id、标题、组件名与用例清单。

**规则**：

1. 模板 id、标题、组件名缺一个就先问，不猜。
2. 用例清单从宿主视觉用例表与前端模板用例表取，不凭空造。
3. 图片从 `runtime/visual/` 里该用例最新一次执行取。

### 二 · 起骨架

**做什么**：把固定资产复制到场景目录。

**规则**：

1. 运行 `node .agents/skills/bgm-visual-review/scripts/scaffold.mjs <场景> --template <id> --title <中文名> --component <组件名>`。
2. 默认落在 `artifacts/reviews/<场景>/`；已有 `config.json` 时不覆盖。

### 三 · 写 config.json

**做什么**：按接口字段树与用例数据填配置。

**规则**：

1. `fields` 按接口字段分组：顶层字段一条，数组元素的字段放 `subfields`；“整组参数”这类伪字段标 `pseudo: true`，不计入字段数。
2. 每个用例写 `caseId / title / field / value`；`value` 只写 `字段：值` 里的值，不写解释。
3. `asserts` 用宿主用例里的 `label` 加一句可读的 `check`（选择器、期望值）；没有断言就留空数组。
4. `points` 写人看基准时要关注的点，3–4 条；只截图的用例可以没有。
5. 不参与批准的用例标 `pass: true`，不写 `image`。
6. 图片复制到 `images/`，在配置里写相对路径与尺寸。

### 四 · 启动与交付

**做什么**：起服务，把地址交给用户。

**规则**：

1. 在场景目录运行 `node approve-server.mjs`，报告 `http://127.0.0.1:4399/`。
2. 服务未起或页面以 `file://` 打开时，页面必须显示提示并禁用批准按钮。
3. 批准后跑一次该用例的视觉回归，确认基线生效。

## 产物

场景目录下的 `config.json`、`images/`、`index.html`、`review.css`、`review.js`、`approve-server.mjs`；批准后新增 `web/visual/baselines/<平台>/<组件>/<caseId>.png`。

## 验收标准

- [ ] 配置里每个 `caseId` 都能在宿主用例表里找到
- [ ] 页面无控制台报错，字段分组、示例值、断言、复核点、截图齐全
- [ ] 点「批准为基线」真的写出 `<组件>/<caseId>.png`（可用临时基线目录验证）
- [ ] `file://` 打开时提示可见、按钮禁用
- [ ] 没有自动批准任何用例
