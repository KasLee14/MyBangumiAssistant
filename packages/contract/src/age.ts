/**
 * AGE 在线播放契约
 *
 * 职责：自动匹配、手动搜索与选中解析的请求和结果形状。
 * 边界：只放类型；抓取、解析与外跳都在各自一侧。
 */

/** AGE 站点唯一允许的来源 */
export const AGE_SITE_ORIGIN = 'https://www.agedm.io';

/** 用户自动匹配时携带的 Bangumi 作品信息 */
export interface AgeAutoRequest {
  /** 请求意图：按当前作品标题自动匹配 */
  mode: 'auto';
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 中文名；可为空 */
  nameCn: string;
  /** 原名；可为空 */
  name: string;
  /** 首播年份；未知为 null */
  year: number | null;
}

/** 手动搜索请求；不自动直达 */
export interface AgeSearchRequest {
  /** 请求意图：只返回候选 */
  mode: 'search';
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 当前搜索关键词 */
  keyword: string;
}

/** 选择候选后的详情解析请求 */
export interface AgeSelectRequest {
  /** 请求意图：解析指定 AGE 条目 */
  mode: 'select';
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 经校验的 AGE 条目 ID */
  ageId: string;
}

/** 宿主 /api/age/resolve 的请求体 */
export type AgeResolveRequest = AgeAutoRequest | AgeSearchRequest | AgeSelectRequest;

/** 当前有效标题：中文名优先，其次原名；都为空返回空串 */
export function ageTitleOf(nameCn: string, name: string): string {
  const cn = nameCn.trim();
  if (cn !== '') return cn;
  return name.trim();
}

/** 一个 AGE 候选条目 */
export interface AgeCandidate {
  /** AGE 条目 ID */
  ageId: string;
  /** 页面显示标题 */
  title: string;
  /** 页面标注的年份；未识别为 undefined */
  year?: number;
  /** 页面标注的类型；未识别为 undefined */
  type?: string;
}

/** 解析结果 */
export type AgeResolveResult =
  | {
      /** 已确认目标 */
      state: 'resolved';
      /** 正片播放页或详情页 */
      target: 'play' | 'detail';
      /** 页面标题或回退标题 */
      title: string;
      /** AGE 条目 ID */
      ageId: string;
      /** 校验通过的目标地址 */
      url: string;
    }
  | {
      /** 需要用户从候选里选择 */
      state: 'candidates';
      /** 本次搜索关键词 */
      keyword: string;
      /** 候选列表 */
      items: AgeCandidate[];
    }
  | {
      /** 没有找到结果 */
      state: 'not_found';
      /** 本次搜索关键词 */
      keyword: string;
    }
  | {
      /** 暂时无法完成查询 */
      state: 'unavailable';
      /** 失败类别 */
      reason: 'timeout' | 'blocked' | 'network' | 'parse';
      /** 面向用户的简短说明 */
      message: string;
    };
