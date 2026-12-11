# config.json

配置驱动整页：字段分组、用例、截图、断言、复核点都写在这里。页面与服务只读它，不读别的数据源。

## 顶层

| 字段 | 类型 | 必填 | 含义 |
|---|---|---|---|
| `template` | string | 是 | 模板 id，用于页面顶部与测试页链接 |
| `title` | string | 是 | 中文名，例如「头像砖」 |
| `component` | string | 是 | 基线目录名，必须与 `web/visual/baselines/<平台>/<component>/` 一致 |
| `testUrl` | string | 否 | 「打开测试页」链接；省略则隐藏 |
| `fields` | Field[] | 是 | 字段分组，顺序即页面顺序 |
| `cases` | Record<string, Case> | 是 | 用例表，键只用于引用 |

## Field

| 字段 | 类型 | 必填 | 含义 |
|---|---|---|---|
| `key` | string | 是 | 分组键，唯一 |
| `name` | string | 是 | 字段名，例如 `items`、`items[*].meta` |
| `type` | string | 否 | 接口类型文本，例如 `readonly TileItem[]` |
| `pseudo` | boolean | 否 | 伪字段（如「整组参数」），不计入字段数 |
| `cases` | string[] | 否 | 直接挂在该字段下的用例键 |
| `subfields` | Field[] | 否 | 嵌套字段；同样支持 `cases` |

```json
{
  "key": "items",
  "name": "items",
  "type": "readonly TileItem[]",
  "cases": ["single", "many", "empty"],
  "subfields": [
    { "key": "item-meta", "name": "items[*].meta", "type": "string | null | undefined", "cases": ["meta-blank"] }
  ]
}
```

## Case

| 字段 | 类型 | 必填 | 含义 |
|---|---|---|---|
| `caseId` | string | 是 | 稳定 ID，与宿主用例表一致，也是基线文件名 |
| `title` | string | 是 | 用例标题 |
| `field` | string | 是 | `字段：值` 里的字段 |
| `value` | string | 是 | `字段：值` 里的值，不写解释 |
| `image` | string | 否 | 截图相对路径；省略表示不截图 |
| `size` | string | 否 | 图注里的尺寸，例如 `1362 × 390` |
| `pass` | boolean | 否 | 只跑断言、不参与批准 |
| `asserts` | Assert[] | 否 | 机器断言 |
| `points` | string[] | 否 | 人工复核点 |

```json
{
  "caseId": "template-tiles@meta-blank",
  "title": "副行全空",
  "field": "items[*].meta",
  "value": "''",
  "image": "images/meta-blank.png",
  "size": "1362 × 350",
  "asserts": [
    { "label": "副行空时不渲染", "check": "<code>.vTileMeta</code> 应匹配 <b>0 个</b>元素" }
  ],
  "points": ["每块只剩名称，副行整体消失", "六块底边仍然齐平"]
}
```

`check` 是 HTML 片段，允许 `<code>` 与 `<b>`；写入前确保只来自本仓库。

## 批准行为

- 页面读 `/api/state` 展示每条用例最近一次执行与基线状态。
- 点「批准为基线」→ `POST /api/approve { "caseId": "..." }`。
- 服务取该用例最新一次执行的 `actual.png`，复制到 `<基线根>/<component>/<caseId>.png`。
- 最近一次执行是 `error`、没有截图、或用例标了 `pass` 时拒绝。
- 有比基线更新的执行时，按钮变「更新基线」。

## 端口与基线根

- 端口：`BGM_REVIEW_PORT`，默认 4399。
- 基线根覆盖：`BGM_REVIEW_BASELINE_ROOT`，只用于验证，不写生产目录。
