/**
 * 放送表模板类型
 *
 * 职责：定义放送日、放送条目与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { ViewFooter } from '../../parts/SiteLink';

/** 放送条目 */
export interface AiringItem {
  /** 作品 id，缺省用序号 */
  id: number | null;
  /** 作品原名 */
  name: string;
  /** 作品中文名，优先展示 */
  nameCn?: string | null | undefined;
  /** 封面地址 */
  image?: string | undefined;
  /** 详情链接 */
  url?: string | null | undefined;
  /** 全站评分 */
  score: number | null;
}

/** 放送日 */
export interface AiringDay {
  /** 周几文本，可空 */
  weekday: string | null;
  /** 当日条目 */
  items: readonly AiringItem[];
}

/** 放送表模板入参 */
export interface AiringTemplateProps {
  /** 放送日，按展示顺序给 */
  days: readonly AiringDay[];
  /** 周历或单日 */
  mode: 'week' | 'single';
  /** 头部标题 */
  title: string;
  /** 每列上限，默认三 */
  cap?: number | undefined;
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
