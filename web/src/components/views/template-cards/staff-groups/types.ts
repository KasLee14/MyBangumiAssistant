/**
 * 名单分组模板类型
 *
 * 职责：定义名单条目与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { ViewFooter } from '../../parts/SiteLink';

/** 名单条目 */
export interface StaffGroupItem {
  /** 人物 id，缺省用序号 */
  id: number | null;
  /** 人物名称 */
  name: string;
  /** 详情链接 */
  url: string | null;
  /** 集数说明 */
  eps?: string | undefined;
  /** 所属职位 */
  group: string | null;
}

/** 名单分组模板入参 */
export interface StaffGroupsTemplateProps {
  /** 人物条目 */
  items: readonly StaffGroupItem[];
  /** 缺职位时的组名 */
  fallbackGroup?: string | undefined;
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
