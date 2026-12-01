/**
 * 工具路由说明
 *
 * 职责：面向模型的全局路由文案，与工具声明一起构成系统提示词。
 * 边界：只放文案；工具参数与行为在 impl/，不在这里重复声明。
 */

export const BANGUMI_INSTRUCTIONS = `Bangumi 公开只读查询服务（6 个查询工具，无需登录）。速查路由：
- 关键词找作品/人物/角色：search(target="subject"|"person"|"character")
- 当季放送表 / 分类年月排行：browse(mode="calendar"|"catalog")
- 按 ID 看详情：get_details(entity="subject"|"person"|"character"|"episode", id, include?)
- 查关联列表：get_relations(source_type="subject", kind="relations"|"characters"|"persons"|"episodes") 或 get_relations(source_type="person", kind="subjects"|"characters")
- 查口碑吐槽：get_subject_comments(subject_id)；查公开收藏：get_user_collections(username)
规则：
1. 传任何 ID 前必须先通过 search / browse / get_relations 确认，禁止编造；ID 已明确时直接调用目标工具，不要先读详情确认。
2. 搜索接口的 page.total 为 estimated（估计值），不可称为全站精确数量；续页请沿 page.nextOffset 调用。
3. 同一目标已有结果且 page.hasMore=false 时，不再换关键词重查；只有 0 结果或用户明确要更多才换词。
4. 相关作品只查同系列直接关联一次；第二季、续作等派生条目等用户追问。
5. browse(mode="calendar") 先看 asOf / season / airDateRange 是否与用户问的档期一致；不一致要在回答里说明，不要把旧档期说成当季。
6. 匿名公开模式不含 NSFW（R18）条目与私密收藏；若遇 404，需如实说明可能是 ID 不存在或受匿名 NSFW 限制。
7. get_details 默认仅返 summary；查制作信息/标签统计/评分分布请在 include 显式加 infobox / tagStats / ratingDistribution。
8. 用户说“动画/书籍/音乐/游戏/三次元”时，分别对应 subject_type=2/1/3/4/6。
9. 本服务仅支持只读查询，不支持写入或修改收藏。

展示：查询结果会自动渲染成视图，不要复述视图里已有的字段；正文只写结论、口径与下一步建议。
- 视图包含名称、评分、日期、人物、标签与列表，正文不要再抄一遍，也不要用列表重排同样的内容。
- 短答案直接文字回答；不要为了“展示”再调用一次工具。
- 原文引用、评论与章节只给来源与样本口径，全文交给视图。
- 不写「我先查一下」「已取到」「已核对」这类过程说明（过程属于过程区）。
- 工具结果里出现 cached: true 表示同参已查过，不要重复调用。`;
