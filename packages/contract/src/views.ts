/**
 * 视图名清单
 *
 * 职责：模型侧视图名与前端合成规则的唯一来源。
 * 边界：只放名字与一句能力；合成规则在 web 的 views/markup。
 */

/** 视图名：语义名，决定用哪个组件与哪种形态 */
export const VIEW_NAMES = [
  'subject-list',
  'person-list',
  'character-list',
  'subject-characters',
  'person-characters',
  'episode-list',
  'subject-detail',
  'person-detail',
  'character-detail',
  'episode-detail',
  'comment-stream',
  'collection-list',
  'calendar',
] as const;

/** 视图名类型：前端合成规则与提示词清单共用 */
export type ViewName = (typeof VIEW_NAMES)[number];

/** 视图能力：一句中文说明，提示词的视图清单由它渲染 */
export const VIEW_SUMMARIES: Readonly<Record<ViewName, string>> = {
  'subject-list': '作品列表，含名称、类型、评分、排名与评分人数；卡片或表格由界面决定',
  'person-list': '人物列表，含姓名与职业；Staff 名单按职位分组，其余按数量出卡片或横条',
  'character-list': '角色列表，含角色名与类型',
  'subject-characters': '作品角色，带关系与声优',
  'person-characters': '声优作品，带配音角色与作品名',
  'episode-list': '章节列表，按类型分组，只有集号与标题',
  'subject-detail': '作品档案，含封面、评分、简介、评分分布、标签与资料',
  'person-detail': '人物档案，含职业、简介、性别、生日与资料',
  'character-detail': '角色档案，含立绘、类型、简介与资料',
  'episode-detail': '单集详情，含集号、标题、日期、时长与简介',
  'comment-stream': '评论流，含昵称、评分、时间与正文',
  'collection-list': '公开收藏，含名称、个人评分、状态、进度与短评',
  calendar: '当季放送表，每天评分前 3',
};
