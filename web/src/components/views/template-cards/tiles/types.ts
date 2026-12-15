/**
 * 头像砖模板类型
 *
 * 职责：定义头像砖条目与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { ViewFooter } from '../../parts/SiteLink';

/** 头像砖条目 */
export interface TileItem {
  /** 实体 id，缺省用序号 */
  id: number | null;
  /** 实体名称 */
  name: string;
  /** 封面地址 */
  image?: string | undefined;
  /** 详情链接 */
  url?: string | null | undefined;
  /** 副行文本 */
  meta?: string | null | undefined;
}

/** 头像砖模板入参 */
export interface TilesTemplateProps {
  /** 砖条目 */
  items: readonly TileItem[];
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
