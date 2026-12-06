/**
 * 视图格式化
 *
 * 职责：把评分、计数、日期与枚举翻成展示文本。
 * 边界：只做文本转换，缺失一律返回 null，由视图决定省略。
 */
import type { TotalKind } from '@bgm/contract';
import {
  CHARACTER_TYPE_LABELS,
  COLLECTION_TYPE_LABELS,
  EPISODE_TYPE_LABELS,
  PERSON_TYPE_LABELS,
  SUBJECT_TYPE_LABELS,
} from '@bgm/contract';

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

/** 作品类型到动词的对照 */
const COLLECT_VERB: Record<number, string> = { 1: '读', 2: '看', 3: '听', 4: '玩', 6: '看' };

/** 性别英文枚举的中文名 */
const GENDER_LABEL: Record<string, string> = { male: '男', female: '女' };

/** 字幕语言：先精确组合后单一语言 */
const LANGUAGE_LABELS: readonly (readonly [RegExp, string])[] = [
  [/简繁日|简繁日双/i, '简繁日'],
  [/简日|简日双语/i, '简日'],
  [/繁日|繁日双语/i, '繁日'],
  [/简繁|简中|繁中|CHS|CHT/i, '简繁'],
  [/简体/i, '简体'],
  [/繁体/i, '繁体'],
  [/RAW/i, 'RAW'],
];

/** 画质档位：先匹配分辨率 */
const RESOLUTION_PATTERN = /(2160p|4K|1080p|720p)/i;

/** 片源：分辨率缺失时兜底 */
const SOURCE_PATTERN = /(BDRip|BDRemux|WEB-DL|WEBRip)/i;

/** 评分：非有限数或 ≤0 视为缺失 */
export function scoreText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return value.toFixed(1);
}

/** 计数：原样输出，不折算单位 */
export function countText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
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
  const base = COLLECTION_TYPE_LABELS[status];
  if (base === undefined) return null;
  const verb = (typeof type === 'number' ? COLLECT_VERB[type] : undefined) ?? '看';
  if (status === 3) return `在${verb}`;
  if (status === 1) return `想${verb}`;
  if (status === 2) return `${verb}过`;
  return base;
}

/** 章节类型：正片、SP、OP、ED、预告、MAD、其他 */
export function episodeTypeText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return EPISODE_TYPE_LABELS[value] ?? null;
}

/** 作品类型：书籍/动画/音乐/游戏/三次元 */
export function subjectTypeText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return SUBJECT_TYPE_LABELS[value] ?? null;
}

/** 人物类型：个人/公司/组合 */
export function personTypeText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return PERSON_TYPE_LABELS[value] ?? null;
}

/** 角色类型：角色/机体/舰船/组织 */
export function characterTypeText(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return CHARACTER_TYPE_LABELS[value] ?? null;
}

/** 总数口径：估计值加「约」，未知不加 */
export function totalKindPrefix(kind: TotalKind | null | undefined): string {
  return kind === 'estimated' ? '约 ' : '';
}

/** 资源标题里的字幕语言 */
export function releaseLanguageText(title: string | null | undefined): string | null {
  if (typeof title !== 'string' || title.length === 0) return null;
  for (const [pattern, label] of LANGUAGE_LABELS) {
    if (pattern.test(title)) return label;
  }
  return null;
}

/** 资源标题里的画质档位 */
export function releaseResolutionText(title: string | null | undefined): string | null {
  if (typeof title !== 'string' || title.length === 0) return null;
  return RESOLUTION_PATTERN.exec(title)?.[1] ?? SOURCE_PATTERN.exec(title)?.[1] ?? null;
}
