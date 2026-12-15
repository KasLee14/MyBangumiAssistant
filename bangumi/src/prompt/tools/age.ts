/**
 * resolve_age 工具契约
 *
 * 职责：AGE 在线播放查询的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/age/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** resolve_age 的调用约定。 */
export const ageContract: ToolContract = {
  tag: 'resolve_age_contract',
  readings: [
    'auto 按作品名匹配；candidates 表示需要用户在候选里选，select 时用返回的 ageId。',
    'resolved 的 url 是宿主校验过的 AGE 播放页或详情页；不要自己拼地址或绕过校验。',
    'not_found 表示 AGE 没有匹配；unavailable 按 reason 说明超时、拦截、网络或解析问题。',
    '本工具只查播放，不查字幕组资源；找下载资源用 get_releases。'
  ],
  example: { mode: 'auto', bgmId: 1424, nameCn: '轻音少女', name: 'けいおん!', year: 2009 }
};
