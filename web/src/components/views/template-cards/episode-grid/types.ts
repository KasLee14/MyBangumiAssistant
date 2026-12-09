/**
 * 章节格模板类型
 *
 * 职责：定义章节条目与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { ViewFooter } from '../../parts/SiteLink';

/** 章节格条目 */
export interface EpisodeGridItem {
  /** 章节 id，缺省用序号 */
  id: number | null;
  /** 章节原名 */
  name: string;
  /** 章节中文名，同名自动省略 */
  nameCn?: string | null | undefined;
  /** 集号，缺失回退排序键 */
  ep: number | null;
  /** 排序键 */
  sort: number | null;
  /** 类型分组名 */
  group: string | null;
  /** 详情链接 */
  url?: string | null | undefined;
}

/** 章节格模板入参 */
export interface EpisodeGridTemplateProps {
  /** 章节条目 */
  items: readonly EpisodeGridItem[];
  /** 缺类型时的组名 */
  fallbackGroup?: string | undefined;
  /** 组头计数单位 */
  unit?: string | undefined;
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
