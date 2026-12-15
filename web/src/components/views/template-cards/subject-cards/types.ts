/**
 * 作品卡片模板类型
 *
 * 职责：定义作品条目与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { ViewFooter } from '../../parts/SiteLink';

/** 作品卡片条目 */
export interface SubjectCardItem {
  /** 条目 id，缺省用序号 */
  id: number | null;
  /** 作品原名 */
  name: string;
  /** 作品中文名，同名自动省略 */
  nameCn?: string | null | undefined;
  /** 封面地址 */
  image?: string | undefined;
  /** 详情链接 */
  url?: string | null | undefined;
  /** 全站评分 */
  score: number | null;
  /** 站内排名 */
  rank: number | null;
}

/** 作品卡片模板入参 */
export interface SubjectCardsTemplateProps {
  /** 作品条目 */
  items: readonly SubjectCardItem[];
  /** 排布：卡片墙或清单行 */
  layout: 'cards' | 'rows';
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
