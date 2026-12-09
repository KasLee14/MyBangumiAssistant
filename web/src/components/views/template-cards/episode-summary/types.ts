/**
 * 单集摘要模板类型
 *
 * 职责：定义单集标题、元信息与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { ViewFooter } from '../../parts/SiteLink';

/** 单集简介 */
export interface EpisodeSummaryText {
  /** 简介正文 */
  text: string;
  /** 截断提示 */
  note?: string | null | undefined;
}

/** 单集摘要模板入参 */
export interface EpisodeSummaryTemplateProps {
  /** 集号文本 */
  number?: string | null | undefined;
  /** 单集原名 */
  name: string;
  /** 单集中文名，同名自动省略 */
  nameCn?: string | null | undefined;
  /** 详情链接 */
  url?: string | null | undefined;
  /** 元信息文本 */
  meta: readonly (string | null)[];
  /** 简介 */
  summary?: EpisodeSummaryText | null | undefined;
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
