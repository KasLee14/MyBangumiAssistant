/**
 * 角色分组模板类型
 *
 * 职责：定义角色条目、说明与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { ViewFooter } from '../../parts/SiteLink';

/** 角色说明：声优文本或作品 */
export type CharacterNote =
  | { kind: 'text'; text: string }
  | {
      kind: 'work';
      title: string;
      url: string | null;
      type: number | null;
      typeLabel: string | null;
    };

/** 角色分组条目 */
export interface CharacterGroupItem {
  /** 角色 id，缺省用序号 */
  id: number | null;
  /** 角色名称 */
  name: string;
  /** 立绘地址 */
  image?: string | undefined;
  /** 详情链接 */
  url: string | null;
  /** 所属分组：定位或职位 */
  group: string | null;
  /** 名下的说明行 */
  note?: CharacterNote | null | undefined;
}

/** 角色分组模板入参 */
export interface CharacterGroupsTemplateProps {
  /** 角色条目 */
  items: readonly CharacterGroupItem[];
  /** 主角组名，出立绘卡 */
  leadGroup?: string | undefined;
  /** 用胶囊的组名 */
  minorGroups?: readonly string[] | undefined;
  /** 组序，未列出的排最后 */
  order?: readonly string[] | undefined;
  /** 缺定位时的组名 */
  fallbackGroup?: string | undefined;
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
