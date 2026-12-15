/**
 * 档案模板类型
 *
 * 职责：定义档案事实、资料行与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { InfoboxItem } from '@bgm/contract';

import type { ViewFooter } from '../../parts/SiteLink';

/** 档案事实行 */
export interface DossierFacts {
  /** 职业或角色类型 */
  lead?: string | null | undefined;
  /** 人物类型 */
  kind?: string | null | undefined;
}

/** 档案简介 */
export interface DossierSummary {
  /** 简介正文 */
  text: string;
  /** 截断提示 */
  note?: string | null | undefined;
}

/** 档案模板入参 */
export interface DossierTemplateProps {
  /** 实体名称 */
  name: string;
  /** 立绘地址 */
  image?: string | undefined;
  /** 详情链接 */
  url: string | null;
  /** 标题旁收藏数 */
  collects: string | null;
  /** 事实行 */
  facts: DossierFacts;
  /** 资料行 */
  rows: readonly (readonly [string, InfoboxItem['value'] | null])[];
  /** 简介 */
  summary?: DossierSummary | null | undefined;
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
