/**
 * get_details 工具契约
 *
 * 职责：get_details 的视图、include 组合与示例，调用后随结果披露。
 * 边界：只放文案；参数契约在 tools/impl，披露在 utils/agent/extension。
 */
import type { PromptSection } from '../../utils/contract/prompt.js';

const DETAILS_CONTRACT_TEXT = `get_details 返回作品、人物、角色或单集详情视图，正文只写结论与口径，不复述视图字段。
默认只含简介；需要制作信息时 include 加 "infobox"，需要标签统计加 "tagStats"，需要评分分布加 "ratingDistribution"。person 与 character 只支持 summary、infobox；episode 只支持 summary。
totalEpisodes 等字段与搜索结果不一致时，只说明「两个口径不一致」，不要自行归因（如正片+番外）；需要确认时查章节列表。
展示：单个对象用 [[view:subject-detail|1424]]（人物 person-detail、角色 character-detail、单集 episode-detail）；正文只写结论与差异。详情不含角色、Staff、评论、章节。
示例：{"entity":"subject","id":1424,"include":["summary","infobox"]}`;

/** get_details 的调用约定。 */
export const detailsContract: PromptSection = { tag: 'details_contract', text: DETAILS_CONTRACT_TEXT };
