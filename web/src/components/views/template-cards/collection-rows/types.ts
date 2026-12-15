/**
 * 收藏行模板类型
 *
 * 职责：定义收藏条目与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { ViewFooter } from '../../parts/SiteLink';

/** 收藏行条目 */
export interface CollectionRowItem {
  /** 条目标识，缺省用序号 */
  id: number | null;
  /** 作品名称 */
  name: string;
  /** 中文名，同名自动省略 */
  nameCn?: string | null | undefined;
  /** 封面地址 */
  image?: string | undefined;
  /** 详情链接 */
  url?: string | null | undefined;
  /** 个人评分 */
  rating: number | null;
  /** 收藏状态文案 */
  status: string | null;
  /** 相对时间 */
  time: string | null;
  /** 短评正文 */
  comment?: string | null | undefined;
}

/** 收藏行模板入参 */
export interface CollectionRowsTemplateProps {
  /** 收藏条目 */
  items: readonly CollectionRowItem[];
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
