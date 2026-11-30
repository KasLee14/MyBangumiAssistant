/**
 * 工具路由说明
 *
 * 职责：面向模型的全局路由文案，与工具声明一起构成系统提示词。
 * 边界：只放文案；工具参数与行为在 impl/，不在这里重复声明。
 */
import { contentGuidance } from '../utils/generated/index.js';

export const BANGUMI_INSTRUCTIONS = `Bangumi 公开只读查询服务（6 个查询工具 + 12 个展示工具，无需登录）。速查路由：
- 关键词找作品/人物/角色：search(target="subject"|"person"|"character")
- 当季放送表 / 分类年月排行：browse(mode="calendar"|"catalog")
- 按 ID 看详情：get_details(entity="subject"|"person"|"character"|"episode", id, include?)
- 查关联列表：get_relations(source_type="subject", kind="relations"|"characters"|"persons"|"episodes") 或 get_relations(source_type="person", kind="subjects"|"characters")
- 查口碑吐槽：get_subject_comments(subject_id)；查公开收藏：get_user_collections(username)
规则：
1. 传任何 ID 前必须先通过 search / browse / get_relations 确认，禁止编造。
2. 搜索接口的 page.total 为 estimated（估计值），不可称为全站精确数量；续页请沿 page.nextOffset 调用。
3. 匿名公开模式不含 NSFW（R18）条目与私密收藏；若遇 404，需如实说明可能是 ID 不存在或受匿名 NSFW 限制。
4. get_details 默认仅返 summary；查制作信息/标签统计/评分分布请在 include 显式加 infobox / tagStats / ratingDistribution。
5. 本服务仅支持只读查询，不支持写入或修改收藏。

展示：需要把结构化数据呈现给用户时，调用下列展示工具之一（一次回答最多 2 个）。先用文字给出结论，再用卡片补充关键数据；卡片里的数字必须来自本轮工具结果，禁止编造；调用展示工具后本步不要再写正文。
${contentGuidance()}`;
