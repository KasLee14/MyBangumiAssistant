/**
 * 工作台导航
 *
 * 职责：在预览与回归之间传递稳定的对象和场景身份。
 * 边界：保留原有模板与组件执行器的查询参数。
 */
import type { RegressionScenarioView as Scene } from '@bgm/contract';

import { isRecord } from './labPayload';

/** 检查场景是否支持本地预览 */
export function canPreview(scene: Scene): boolean {
  return scene.moduleKind === 'template'
    ? scene.moduleKey !== 'workbench'
    : scene.moduleKind === 'component' && !scene.sources.includes('live');
}

/** 从目录场景构建预览地址 */
export function previewParams(scene: Scene): URLSearchParams {
  if (scene.moduleKind === 'template')
    return new URLSearchParams({
      tab: 'template',
      template: scene.moduleKey,
      templateCase: typeof scene.args.case === 'string' ? scene.args.case : 'default',
      scene: scene.id
    });
  const state = scene.args.case ?? scene.args.variant;
  return new URLSearchParams({
    tab: 'lab',
    kind: scene.moduleKey,
    case:
      state === 'empty' || state === 'error' || state === 'unknownKind' || state === 'unknownTool'
        ? state
        : 'default',
    scene: scene.id
  });
}

/** 从场景预设取得隔离的初始载荷 */
export function scenarioSample(scene: Scene | undefined, sample: unknown): unknown {
  if (typeof scene?.args.payload === 'string') return JSON.parse(scene.args.payload) as unknown;
  const variant = scene?.args.variant;
  const next: unknown = structuredClone(sample);
  if (isRecord(next) && Array.isArray(next.data)) {
    if (variant === 'four' || variant === 'five')
      next.data = next.data.slice(0, variant === 'four' ? 4 : 5);
    if (variant === 'fallback') {
      const [first, second] = next.data as Record<string, unknown>[];
      if (first && second && isRecord(first.author) && isRecord(second.author)) {
        Object.assign(first.author, { nickname: '', username: '回退用户' });
        Object.assign(first, { comment: '', commentTruncated: true, commentTotalChars: 1234 });
        Object.assign(second.author, { nickname: null, username: null });
      }
    }
  }
  return next;
}

/** 生成场景看板或详情地址 */
export function regressionParams(scene: Scene, detail = true): URLSearchParams {
  return new URLSearchParams({
    tab: 'regression',
    suite: scene.moduleKind,
    object: scene.moduleId,
    ...(detail ? { detail: scene.id } : {})
  });
}
