/**
 * 评论卡模板类型
 *
 * 职责：定义评论条目与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { ViewFooter } from '../../parts/SiteLink';

/** 评论卡条目 */
export interface CommentCardItem {
  /** 评论 id，缺省用序号 */
  id: number | null;
  /** 作者显示名 */
  name: string;
  /** 头像地址 */
  avatar: string | null;
  /** 作者主页 */
  home: string | null;
  /** 相对时间 */
  time: string | null;
  /** 收藏状态 */
  status: string | null;
  /** 个人评分 */
  rating: number | null;
  /** 正文 */
  text: string;
  /** 截断提示 */
  cutNote: string | null;
}

/** 评论卡模板入参 */
export interface CommentCardsTemplateProps {
  /** 评论条目 */
  items: readonly CommentCardItem[];
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
