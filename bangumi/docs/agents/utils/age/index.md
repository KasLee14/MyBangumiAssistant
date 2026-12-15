# age：AGE 在线播放解析

## 功能介绍

为「我的 Bangumi」的资源抽屉提供 AGE 外链：宿主按作品标题自动匹配、解析详情页第一集，或按用户关键词返回候选、按选中 ID 解析。只读 `https://www.agedm.io`，不写 Bangumi 账户、标题、进度或本地映射。

契约在 `packages/contract/src/age.ts`（`AgeResolveRequest`、`AgeResolveResult`、`AgeCandidate`、`AGE_SITE_ORIGIN`、`ageTitleOf`），HTTP 命令为 `POST /api/age/resolve`，由 `api-routes.ts` 校验后交给 `WebServices.resolveAge`。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/age/client.ts` | `createAgeClient`：固定 HTTPS 来源、代理、15 秒超时、2 MiB 响应上限、手动跟随与逐跳校验重定向；403/429/验证页归 `blocked` | 改抓取、请求限制或失败分类 |
| `bangumi/src/utils/age/parser.ts` | 容错标签树、搜索候选提取、详情页第一集提取与播放链接校验；`AGE_ORIGIN` 与路径校验集中在这里 | 站点改版、放宽或收紧解析规则 |
| `bangumi/src/utils/age/matcher.ts` | `normalizeTitle` / `titleKey` / `sameTitle` / `pickAutoCandidate`：NFKC、大小写、空白与等价符号；只用规范化标题等价与年份不冲突判定唯一命中 | 改标题匹配、防止跨季误跳 |
| `bangumi/src/utils/age/service.ts` | `AgeService.resolve`：串联搜索、自动匹配、详情解析与错误映射；不持状态、不落盘 | 改结果分支或错误文案 |
| `bangumi/src/utils/age/index.ts` | 域导出面 | 跨域引用 |
| `packages/contract/src/age.ts` | 跨端请求/结果形状与来源常量 | 两端同时改字段 |
| `bangumi/src/utils/web/api-routes.ts` | `ageResolveRequestOf` 与 `handleAgeResolve`：只收 `auto` / `search` / `select`，`select` 的 `ageId` 必须是数字 | 改 HTTP 入口或参数上限 |

## 规范

**1. 来源与路径白名单是硬边界。**

- **规则**：只允许 `https://www.agedm.io` 的 `/search`、`/detail/{id}`、`/play/{id}/{线路}/{剧集}`，页面里同站 `http://www.agedm.io` 链接统一升级为 `https`；拒绝携带用户信息的 URL、外站、协议相对地址、`javascript:` 与其他条目的播放链接。重定向逐跳复核，跨站或跨 ID 直接归 `blocked`，不跟随。
- **为什么**：搜索结果和详情链接来自第三方页面，任何一条被污染都可能把用户带到广告或别的条目。
- **后果**：不校验就会跨季误跳或把任意地址交给系统浏览器。

**2. 自动直达只认唯一等价标题且无可靠年份冲突。**

- **规则**：`pickAutoCandidate` 只在规范化标题与当前有效标题（中文名优先、原名兜底）等价、候选唯一且双方年份不冲突时返回；候选按 AGE ID 去重，不按同名去重。没有唯一命中时返回全部候选，不请求详情；强制重新匹配走 `mode: 'search'`，只返回候选。
- **为什么**：AGE 同一系列搜出多季且标题可能只差季度；列表首项或相似度会把不同季的作品互相替代。
- **后果**：去掉唯一与年份判断后，搜第一季可能打开最新一季。

**3. 第一集只认实际 href，详情页可降级。**

- **规则**：详情页详情标题优先取详情标题节点，再回落 `title` 与 `h1`。按线路出现顺序找第一条具有明确第一集的 (`第 1 集` / `第一集` / 单独的 `1` 等) 且不是预告、PV、SP、特典或第 0 集的链接；无法识别第一集但详情页结构正常时返回 `target: 'detail'`，由界面提示去 AGE 选集。只有一条明确非预告播放链接时允许作为单片入口。不按数组位置或 ID 拼播放地址。
- **为什么**：线路顺序与剧集标识不是可推导的编号，页面改版后拼接必然错。
- **后果**：拼地址会把用户送进不存在的集数，且错误在跳转前不可见。

**4. 页面状态与网络失败分开反馈。**

- **规则**：HTTP 401/403/429/451/503 或验证页归 `blocked`；其他非 2xx 与连接失败归 `network`；超时归 `timeout`；结构无法识别的正常页面归 `parse`；只有识别到正常页面且确实无结果才返回 `not_found`。验证页只看 Cloudflare/标题/正文验证特征，普通页面的表单 `captcha` 字段不算验证页。面向用户的 `message` 只用固定短句，不回传页面正文或堆栈。
- **为什么**：把验证页当空结果会让用户反复改词，把网络错误当未找到会掩盖站点或代理问题。
- **后果**：错误类别丢失，界面无法给出重试或浏览器打开的选择。

**5. 不持久化、不参与下载与订阅状态。**

- **规则**：`AgeService` 每次调用独立；手动选择只对本次请求有效，不写回标题、收藏、订阅、进度或映射表。AGE 失败不改变 AniBT 资源列表与下载器状态。
- **为什么**：这是 A 方案的边界：只做一次外链。
- **后果**：一旦写入本地绑定，用户改选版本后会被旧映射带回错误季度。

## 测试

- `npm run test:age`：只跑 AGE 离线夹具（解析、匹配、链接限制、失败分类、重定向）。
- `npm run test:host`：下载域与 AGE 用例一起跑，已接入正式宿主检查链。
- 前端控制器与界面断言在 `web/src/utils/age/ageResolve.test.ts`、`web/src/page/mainPage/components/me/MeAgePanel.test.tsx`，共享工具见 `web/docs/agents/utils/index.md`。
