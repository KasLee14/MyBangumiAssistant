/**
 * 资源行模板类型
 *
 * 职责：定义资源条目与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { ViewFooter } from '../../parts/SiteLink';

/** 资源行条目 */
export interface ReleaseRowItem {
  /** 种子标识 */
  id: string;
  /** 资源标题 */
  title: string;
  /** 字幕组 */
  subgroup: string;
  /** 字幕语言 */
  language: string | null;
  /** 画质档位 */
  resolution: string | null;
  /** 文件体积 */
  size: string;
  /** 相对时间 */
  time: string | null;
  /** 详情页地址 */
  episodeUrl: string;
  /** 种子下载地址 */
  torrentUrl: string;
}

/** 资源行模板入参 */
export interface ReleaseRowsTemplateProps {
  /** 资源条目 */
  items: readonly ReleaseRowItem[];
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
