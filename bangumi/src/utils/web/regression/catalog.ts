/**
 * 回归用例目录
 *
 * 职责：把交互与视觉用例拼成统一清单，补齐聚合键、参数与示例图。
 * 边界：只读用例定义与文件，不执行、不改用例。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  REGRESSION_INPUTS,
  type RegressionCaseView,
  type RegressionCatalogView,
  type ToolResultKind
} from '@bgm/contract';

import {
  INTERACTION_CASES,
  type InteractionCase,
  type InteractionStep
} from '../interaction/index.js';
import { VISUAL_CASES, type VisualCaseDef } from '../visual/index.js';
import { hasBaseline, readBaseline, repoRoot } from '../visual/store.js';
import { inventory } from './inventory.js';
import { buildScenarios } from './scenarios.js';

/** 场景示例图目录 */
export function sceneRoot(): string {
  return join(repoRoot(), 'web', 'visual', 'scenes');
}

/** 一条交互用例的示例图路径 */
export function scenePath(caseId: string): string {
  return join(sceneRoot(), caseId + '.png');
}

/** 交互用例是否已有示例图 */
export function hasScene(caseId: string): boolean {
  return existsSync(scenePath(caseId));
}

/** 取用例里的真实会话输入 */
function turnInputs(item: InteractionCase): string[] {
  return item.steps
    .filter((step): step is Extract<InteractionStep, { kind: 'turn' }> => step.kind === 'turn')
    .map(step => step.input);
}

/** 交互用例的输入参数 */
function interactionArgs(item: InteractionCase): Record<string, unknown> {
  if (item.mode === 'flow') return { session: '独立内存会话', inputs: turnInputs(item) };
  if (item.mode === 'replay' || item.mode === 'live') {
    return REGRESSION_INPUTS[item.template as ToolResultKind] ?? {};
  }
  return item.width === undefined
    ? { template: item.template }
    : { template: item.template, width: item.width };
}

/** 一条交互用例的公开事实 */
function interactionView(item: InteractionCase): RegressionCaseView {
  const category = item.mode ?? 'mock';
  return {
    id: item.id,
    category,
    groupId: category === 'flow' ? item.id : item.template,
    scope: category === 'mock' ? 'template' : 'component',
    label: item.label,
    note: item.note,
    steps: item.steps.map(step => step.label),
    args: interactionArgs(item),
    hasScene: hasScene(item.id)
  };
}

/** 一条视觉用例的公开事实 */
function visualView(def: VisualCaseDef): RegressionCaseView {
  return {
    id: def.id,
    category: 'visual',
    groupId: def.template ?? def.kind,
    scope: def.template === undefined ? 'component' : 'template',
    label: def.title,
    note: def.note,
    steps: (def.assert ?? []).map(item => item.label),
    args: {},
    hasScene: def.shot !== 'none' && hasBaseline(def.component, def.id)
  };
}

/** 是否有可用的场景示例图 */
function hasSceneImage(caseId: string): boolean {
  if (hasScene(caseId)) return true;
  const def = VISUAL_CASES.find(item => item.id === caseId);
  return def !== undefined && def.shot !== 'none' && hasBaseline(def.component, def.id);
}

/** 全部回归用例：交互在前、视觉在后；场景从同一份用例派生 */
export function regressionCatalog(): RegressionCatalogView {
  const cases: RegressionCaseView[] = [
    ...INTERACTION_CASES.map(interactionView),
    ...VISUAL_CASES.filter(def => def.component !== 'SelfCheck').map(visualView)
  ];
  return { cases, rules: inventory(cases), scenarios: buildScenarios(hasSceneImage) };
}

/** 取用例示例图：交互取截图目录，视觉取已批准的基线图 */
export function sceneImage(caseId: string): Buffer | undefined {
  if (hasScene(caseId)) return readFileSync(scenePath(caseId));
  const def = VISUAL_CASES.find(item => item.id === caseId);
  return def === undefined ? undefined : readBaseline(def.component, def.id);
}
