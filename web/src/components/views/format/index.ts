/**
 * 视图格式化
 *
 * 职责：把评分、计数、日期与枚举翻成展示文本。
 * 边界：只做文本转换，缺失一律返回 null，由视图决定省略。
 */
import type { TotalKind } from '@bgm/contract';

/** 作品类型中文名 */
const SUBJECT_LABEL: Record<number, string> = { 1: '书籍', 2: '动画', 3: '音乐', 4: '游戏', 6: '三次元' };

/** 职业英文枚举的中文名 */
const CAREER_LABEL: Record<string, string> = {
  producer: '制作人',
  mangaka: '漫画家',
  artist: '艺术家',
  seiyu: '声优',
  writer: '作家',
  illustrator: '插画师',
  actor: '演员',
};

/** 收藏状态的短标签 */
const COLLECT_LABEL: Record<number, string> = { 1: '想看', 2: '看过', 3: '在看', 4: '搁置', 5: '抛弃' };

/** 作品类型到动词的对照 */
const COLLECT_VERB: Record<number, string> = { 1: '读', 2: '看', 3: '听', 4: '玩', 6: '看' };

/** 章节类型的中文名 */
const EPISODE_TYPE_LABEL: Record<number, string> = {
  0: '正片',
  1: 'SP',
  2: 'OP',
  3: 'ED',
  4: '预告',
  5: 'MAD',
  6: '其他',
};

/** 人物类型的中文名 */
const PERSON_TYPE_LABEL: Record<number, string> = { 1: '个人', 2: '公司', 3: '组合' };

/** 角色类型的中文名 */
const CHARACTER_TYPE_LABEL: Record<number, string> = { 1: '角色', 2: '机体', 3: '舰船', 4: '组织' };

/** 性别英文枚举的中文名 */
const GENDER_LABEL: Record<string, string> = { male: '男', female: '女' };

/** 评分：非有限数或 ≤0 视为缺失 */
export function scoreText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return value.toFixed(1);
}

/** 计数：万位以上折成「x.x 万」 */
export function countText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value >= 10000) return `${(value / 10000).toFixed(1)} 万`;
  return String(value);
}

/** 日期：取前 10 位并把连字符换成点 */
export function dateText(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  return value.slice(0, 10).replace(/-/g, '.');
}

/** 年份：取日期的前 4 位 */
export function yearText(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  return value.slice(0, 4);
}

/** 相对时间：今天/昨天/N 天前/N 个月前/N 年前 */
export function relTimeText(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return value;
  const days = Math.floor((Date.now() - at) / 86400000);
  if (days <= 0) return '今天';
  if (days === 1) return '昨天';
  if (days < 30) return `${days} 天前`;
  if (days < 365) return `${Math.floor(days / 30)} 个月前`;
  return `${Math.floor(days / 365)} 年前`;
}

/** 职业：英文枚举翻中文并用间隔号连接 */
export function careerText(value: readonly string[] | null | undefined): string | null {
  const labels = (value ?? [])
    .filter(item => typeof item === 'string' && item.length > 0)
    .map(item => CAREER_LABEL[item] ?? item);
  return labels.length > 0 ? labels.join(' · ') : null;
}

/** 性别：male/female 翻中文，其余原样 */
export function genderText(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  return GENDER_LABEL[value] ?? value;
}

/** 收藏状态：按媒体类型选「看/读/听/玩」 */
export function statusShort(
  status: number | null | undefined,
  type: number | null | undefined,
): string | null {
  if (typeof status !== 'number' || !Number.isFinite(status)) return null;
  const base = COLLECT_LABEL[status];
  if (base === undefined) return null;
  const verb = (typeof type === 'number' ? COLLECT_VERB[type] : undefined) ?? '看';
  if (status === 3) return `在${verb}`;
  if (status === 1) return `想${verb}`;
  if (status === 2) return `${verb}过`;
  return base;
}

/** 章节类型：正片/SP/OP/ED/预告/MAD/其他 */
export function episodeTypeText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return EPISODE_TYPE_LABEL[value] ?? null;
}

/** 作品类型：书籍/动画/音乐/游戏/三次元 */
export function subjectTypeText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return SUBJECT_LABEL[value] ?? null;
}

/** 人物类型：个人/公司/组合 */
export function personTypeText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return PERSON_TYPE_LABEL[value] ?? null;
}

/** 角色类型：角色/机体/舰船/组织 */
export function characterTypeText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return CHARACTER_TYPE_LABEL[value] ?? null;
}

/** 总数口径：估计值加「约」，未知不加 */
export function totalKindPrefix(kind: TotalKind | null | undefined): string {
  return kind === 'estimated' ? '约 ' : '';
}
