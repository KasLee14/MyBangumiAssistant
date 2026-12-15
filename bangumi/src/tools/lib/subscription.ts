/**
 * 订阅规则输入契约
 *
 * 职责：预览与保存规则共用同一组字段，模型侧只写一份参数说明。
 * 边界：只做 zod 字段与规则转换，不含业务调用。
 */
import * as z from 'zod';

import type { SubscriptionDownloadRule } from '@bgm/contract';

/** 规则字段表 */
export const subscriptionRuleShape = {
  enabled: z.boolean().default(true).describe('是否开启自动下载；设为 false 等于仅订阅资源'),
  groupName: z.string().max(200).optional().describe('字幕组名；省略表示不限'),
  resolution: z.string().max(40).optional().describe('分辨率，例如 1080p；省略表示不限'),
  subtitle: z
    .enum(['EXTERNAL', 'INTERNAL', 'EMBEDDED', 'NONE'])
    .optional()
    .describe('字幕类型；省略表示不限'),
  scope: z
    .enum(['future', 'latest', 'from'])
    .default('future')
    .describe('下载范围：future 仅新集，latest 最新一集起，from 指定集数起'),
  startEpisode: z.number().int().min(1).max(9999).optional().describe('scope=from 时的起始集数'),
  savePath: z.string().max(2048).optional().describe('自定义保存目录；省略按番名生成'),
  includeKeywords: z.string().max(500).optional().describe('标题必须包含的关键词，空格分隔'),
  excludeKeywords: z.string().max(500).optional().describe('标题需要排除的关键词，空格分隔')
} as const;

/** 规则字段的 zod 对象类型 */
export type SubscriptionRuleArgs = z.infer<z.ZodObject<typeof subscriptionRuleShape>>;

/** 规整可空文本 */
function nullable(value: string | undefined): string | null {
  const text = (value ?? '').trim();
  return text === '' ? null : text;
}

/** 把参数转成契约规则 */
export function ruleFromArgs(args: SubscriptionRuleArgs): SubscriptionDownloadRule {
  return {
    enabled: args.enabled,
    groupName: nullable(args.groupName),
    resolution: nullable(args.resolution),
    subtitle: args.subtitle ?? null,
    scope: args.scope,
    startEpisode: args.scope === 'from' ? (args.startEpisode ?? 1) : null,
    savePath: nullable(args.savePath),
    includeKeywords: (args.includeKeywords ?? '').trim(),
    excludeKeywords: (args.excludeKeywords ?? '').trim()
  };
}
