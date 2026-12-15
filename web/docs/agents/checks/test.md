# test：业务投影断言

## 功能介绍

`npm run test` 用 Vitest 在 Node 里跑 `web/src/**/*.test.ts(x)`，不起浏览器、不请求宿主、不出网。大多数业务投影直接调用业务组件，断言它交给模板的参数对象；资源卡因接通 store 动作，测试改为断言纯投影函数与模板静态标记：覆盖 12 个模板与 18 种结果入口，包含入口参数化、空数组、0 值、空串、缺失可选字段、旧载荷降级与页脚引用。

它与视觉回归是两层：这里量「传了什么」（载荷到模板参数的投影、排布选择、原样透传），视觉回归量「长什么样」，并另以 DOM 断言检查渲染出了哪些对象、字段与链接。

## 索引

表内是模板业务投影测试；其余纯函数测试与所在模块同目录。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `vitest.config.ts` | 运行器配置：`src/**/*.test.ts(x)`、node 环境 | `web/vitest.config.ts` | 改测试范围或运行环境 |
| `ageResolve.test.ts` | AGE 在线播放状态机：候选/失败/成功流转、8-A 至 8-G 的过期请求与取消、点击合并、重试清理、等待页被关闭或被拦截、非法地址拒绝、搜索链接编码 | `web/src/utils/age/ageResolve.test.ts` | 改 AGE 异步生命周期、重试或外跳校验 |
| `MeAgePanel.test.tsx` | AGE 界面静态渲染：动作按钮顺序、无演示控件、候选年份/类型/同名 ID、加载可取消、错误可重试、详情降级提示与重新匹配；面板取自共享层 | `web/src/page/mainPage/components/me/MeAgePanel.test.tsx` | 改 AGE 面板文案、候选展示或按钮顺序 |
| `SubjectSearch.test.ts` | 作品搜索 → 作品卡片参数：七字段投影、4/5 条排布分界、空数组、可选字段与有值封面原样透传、0 分与 0 名次不折成 null、页脚引用 | `web/src/components/views/template-cards/subject-cards/cards/SubjectSearch.test.ts` | 改投影口径或排布边界 |
| `SubjectViews.test.ts` | 作品搜索、分类浏览、关联作品、参与作品四个入口 → 作品卡片参数：同两/五条数据的投影、排布与页脚引用一致 | `web/src/components/views/template-cards/subject-cards/cards/SubjectViews.test.ts` | 改入口接线或共享投影 |
| `TilesViews.test.ts` | 人物搜索、角色搜索 → 头像砖参数：职业/类型副行回退、空串过滤、未知枚举原样、缺图缺链、空数组与页脚引用 | `web/src/components/views/template-cards/tiles/cards/TilesViews.test.ts` | 改搜索投影或副行口径 |
| `CharacterGroupsViews.test.ts` | 作品角色、配音角色 → 角色分组参数：声优过滤与连接、作品中文名回退、分组常量、条目字段与页脚引用 | `web/src/components/views/template-cards/character-groups/cards/CharacterGroupsViews.test.ts` | 改角色投影或分组常量 |
| `SubjectPersons.test.ts` | 制作人员 → 名单分组参数：relation 缺失折 null、eps 原样透传、空数组与页脚引用 | `web/src/components/views/template-cards/staff-groups/cards/SubjectPersons.test.ts` | 改制作人员投影 |
| `Calendar.test.ts` | 每日放送 → 放送表参数：周几排序与缺失垫底、聚焦切换与未命中回落、标题回退、条目投影、单周/单日页脚引用 | `web/src/components/views/template-cards/airing/cards/Calendar.test.ts` | 改日历投影或模式选择 |
| `UserCollections.test.ts` | 公开收藏 → 收藏行参数：九个字段、残片条目兜底、状态动词按作品类型区分、缺失短评、0 分、空数组与页脚引用 | `web/src/components/views/template-cards/collection-rows/cards/UserCollections.test.ts` | 改收藏投影或状态口径 |
| `Releases.test.tsx` | AniBT 资源卡：字幕组/语言/格式/大小/时间/集数投影、偏好排序、默认收起两行、无磁力只隐藏复制按钮、旧载荷降级为提示且不渲染旧链接 | `web/src/components/views/template-cards/release-rows/cards/Releases.test.tsx` | 改资源投影、任务状态或旧载荷降级 |
| `SubjectComments.test.ts` | 评论 → 评论卡参数：作者名回退链、空正文兜底、截断提示、状态动词、展示条数上限、0 分、空数组与页脚引用 | `web/src/components/views/template-cards/comment-cards/cards/SubjectComments.test.ts` | 改评论投影或截断口径 |
| `SubjectDetail.test.ts` | 作品详情 → 详情面板参数：七字段主栏与侧栏、话数与日期优先级、0 值与缺失、简介截断、infobox 缺失与资料行顺序 | `web/src/components/views/template-cards/subject-detail/cards/SubjectDetail.test.ts` | 改详情投影或资料行口径 |
| `DossierViews.test.ts` | 人物详情、角色详情 → 档案参数：事实行、资料去重与十条上限、生日、简介截断、收藏数兜底、类型标签回退与页脚引用 | `web/src/components/views/template-cards/dossier/cards/DossierViews.test.ts` | 改档案投影或资料行口径 |
| `EpisodeDetail.test.ts` | 单集详情 → 单集摘要参数：集号回退链、元信息、时长换算与回退、0 条评论、空简介、截断提示与页脚引用 | `web/src/components/views/template-cards/episode-summary/cards/EpisodeDetail.test.ts` | 改单集投影或文本口径 |
| `Episodes.test.ts` | 章节列表 → 章节格参数：七字段、分组标签与枚举回退、0 集、空数组与页脚引用 | `web/src/components/views/template-cards/episode-grid/cards/Episodes.test.ts` | 改章节投影或分组回退 |

## 规则

**1. 优先断言参数对象；有真实动作的业务组件测投影与模板静态标记。**

- **规则**：不依赖 store 的业务组件可直接调用取返回的 React element，断言 `element.props`；资源卡这类接通 store 与动作的组件，测试其纯投影函数与模板的静态标记，不把网络或真实任务写进单测；断言期望值内联写在测试里，不落快照文件。
- **为什么**：业务层的接口就是模板参数；渲染模板会让模板一改样式、业务测试也跟着红，这层就失去了「红了能定位到投影」的价值。内联期望在 review 时读得出来，快照则容易被人一把 `-u` 刷掉。
- **后果**：一旦在业务测试里渲染 DOM，模板改形态这层就跟着红，分不清是投影错还是形态错。

**2. 断言的是「不降级」。**

- **规则**：可选字段缺失、空串、`null` 都断言原样透传，不折成 `undefined` 或兜底文案；判空、缺图兜底、同名省略都归模板。
- **为什么**：这层是分层边界的护栏——谁把降级逻辑挪进业务层，测试立刻红。
- **后果**：降级一旦散到两层，同一条规则会有两份实现，随后各自漂移。

**3. 同一模板的多个入口用参数化覆盖。**

- **规则**：同一模板有多个业务入口时，把共同断言写成 `it.each` 的入口参数，再对入口独有规则单列用例；空数组、页脚引用与多对象身份在每个入口都要断言。
- **为什么**：入口只改接线时，共享投影与常量应一次被所有入口验证；只测一个入口会让另一个入口漏传分组或页脚。
- **后果**：另一个入口静默丢失分组常量或页脚引用，只有到视觉层才可能露出。

## 边界

不覆盖模板形态（视觉回归负责）、不覆盖容器四态（`ToolResultView` 的失败与空态）、不覆盖交互。改 `web/src/**` 之后仍要跑 `npm run check`，本步已在那条链里。
