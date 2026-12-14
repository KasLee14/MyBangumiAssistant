/**
 * 枚举中文标签
 *
 * 职责：作品、章节、收藏、人物与角色五组枚举的唯一中文名。
 * 边界：只放常量；投影与展示都从这里引，不再各写一份。
 */

export const SUBJECT_TYPE_LABELS: Record<number, string> = {
  1: '书籍',
  2: '动画',
  3: '音乐',
  4: '游戏',
  6: '三次元'
};

export const EPISODE_TYPE_LABELS: Record<number, string> = {
  0: '正片',
  1: 'SP',
  2: 'OP',
  3: 'ED',
  4: '预告/宣传/广告',
  5: 'MAD',
  6: '其他'
};

export const COLLECTION_TYPE_LABELS: Record<number, string> = {
  1: '想看/想读/想听/想玩',
  2: '看过/读过/听过/玩过',
  3: '在看/在读/在听/在玩',
  4: '搁置',
  5: '抛弃'
};

export const PERSON_TYPE_LABELS: Record<number, string> = {
  1: '个人',
  2: '公司',
  3: '组合'
};

export const CHARACTER_TYPE_LABELS: Record<number, string> = {
  1: '角色',
  2: '机体',
  3: '舰船',
  4: '组织'
};

export const SUBTITLE_LABELS: Record<string, string> = {
  EXTERNAL: '外挂字幕',
  INTERNAL: '内封字幕',
  EMBEDDED: '内嵌字幕',
  NONE: '无字幕'
};
