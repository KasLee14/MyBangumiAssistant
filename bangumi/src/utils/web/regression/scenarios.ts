/**
 * 回归场景映射
 *
 * 职责：把原始用例按模块与业务场景聚合，给出检查项与可读文案。
 * 边界：只读用例定义；执行与结果由 run 模块负责。
 */
import {
  REGRESSION_INPUTS,
  type RegressionCheckStepView,
  type RegressionCheckView,
  type RegressionModuleKind,
  type RegressionScenarioView,
  type RegressionSource,
  type ToolResultKind
} from '@bgm/contract';

import { INTERACTION_CASES, type InteractionCase } from '../interaction/index.js';
import { VISUAL_CASES, type VisualCaseDef } from '../visual/index.js';

/** 检查项排序：断言、视觉、交互 */
const CHECK_ORDER: readonly RegressionCheckView['kind'][] = ['assertion', 'visual', 'interaction'];

/** 来源排序 */
const SOURCE_ORDER: readonly RegressionSource[] = ['sample', 'replay', 'live', 'flow'];

/** 模块排序：模板、组件、用户流程 */
const MODULE_ORDER: readonly RegressionModuleKind[] = ['template', 'component', 'page', 'flow'];

/** 场景中文名覆盖：键是 `<模块类别>:<模块键>:<场景键>` */
const SCENE_LABEL: Readonly<Record<string, string>> = {
  'template:comment-cards:default': '正常结果',
  'template:comment-cards:overflow': '长短评混排'
};

/** 同一场景的用例归并：原始用例 ID → 场景键 */
const SCENE_ALIAS: Readonly<Record<string, string>> = {
  'replay-subject_search': 'baseline',
  'replay-subject_browse': 'baseline',
  'replay-subject_search-empty': 'empty',
  'replay-subject_search-error': 'error',
  'subject-search@link': 'cards-3'
};

/** 检查项文案覆盖：键是 `<原始用例 ID>#<类别>` */
const CHECK_COPY: Readonly<
  Record<string, { title: string; steps?: readonly RegressionCheckStepView[] }>
> = {
  'template-character-groups@default#assertion': {
    title: '角色分组与展示规则',
    steps: [
      {
        action: '展示四组角色',
        points: [
          '主角、配角、闲角和其他四组均可见',
          '主角显示 2 张立绘卡，配角显示 2 条名单行',
          '闲角和其他合计显示 3 枚标签',
          '首张立绘名为「角色 201」，链接指向该角色主页',
          '未传入页脚参数时，底部不显示外链'
        ]
      }
    ]
  },
  'template-comment-cards@default#assertion': {
    title: '评论数量、作者和截断提示',
    steps: [
      {
        action: '展示三张评论卡',
        points: [
          '三张评论卡都在',
          '首张作者名是「示例用户 1」',
          '只有第三张带截断提示',
          '未传入页脚参数时，底部不显示外链'
        ]
      }
    ]
  },
  'template-comment-cards@default#visual': { title: '评论卡排版与样式' },
  'template-comment-cards@overflow#assertion': {
    title: '正文与展开按钮数量',
    steps: [
      {
        action: '展示两条长评和一条短评',
        points: ['三条评论正文都在', '两条长评可以展开，短评没有展开按钮']
      }
    ]
  },
  'subject-search@baseline#assertion': {
    title: '搜索结果的数量、名称与链接',
    steps: [
      {
        action: '展示八条搜索结果',
        points: [
          '结果走清单行，共八条',
          '首行名称是「けいおん！」',
          '首行链接指向作品 1424 的主页',
          '底部有且只有一条外链'
        ]
      }
    ]
  },
  'comment-toggle-1440#interaction': {
    title: '长评展开与收起（1440px）',
    steps: [
      {
        action: '展示两条长评和一条短评',
        points: ['两条长评折叠', '短评没有展开按钮'],
        detailAt: 0
      },
      {
        action: '点击第一条长评的「展开」',
        points: ['第一条正文完整显示', '第二条仍然折叠'],
        detailAt: 2
      },
      {
        action: '按 Enter 收起第一条长评',
        points: ['第一条恢复折叠', '第二条保持原状'],
        detailAt: 4
      }
    ]
  },
  'comment-toggle-960#interaction': {
    title: '长评展开与收起（960px）',
    steps: [
      {
        action: '展示两条长评和一条短评',
        points: ['两条长评折叠', '短评没有展开按钮'],
        detailAt: 0
      },
      {
        action: '点击第一条长评的「展开」',
        points: ['第一条正文完整显示', '第二条仍然折叠'],
        detailAt: 2
      },
      {
        action: '按 Enter 收起第一条长评',
        points: ['第一条恢复折叠', '第二条保持原状'],
        detailAt: 4
      }
    ]
  },
  'template-switch#interaction': {
    title: '切换模板后地址与预览同步',
    steps: [
      { action: '点击左侧「角色分组」', points: ['角色分组被选中'] },
      { action: '观察地址栏', points: ['template 参数切到 character-groups'] },
      { action: '观察预览区', points: ['出现角色分组内容'] }
    ]
  }
};

/** 组件模块的展示校验观察点 */
const COMPONENT_POINTS: Readonly<Record<ToolResultKind, readonly string[]>> = {
  subject_search: [
    '结果条数与布局符合条数规则：不超过四条走卡片墙，超过四条走清单行',
    '首条名称与链接指向搜索命中的作品',
    '封面、评分与 Rank 与返回数据一致'
  ],
  subject_browse: ['榜单表按返回数据渲染', 'Rank 并进标题，没有类型与日期列'],
  subject_relations: ['关联作品按卡片或清单渲染', '每条都链接到对应作品页'],
  person_subjects: ['人物参与作品按卡片或清单渲染', '每条都链接到对应作品页'],
  subject_comments: ['评论数量不超过展示上限', '作者名、作者链接与正文与返回数据一致'],
  subject_details: ['标题、评分、收藏构成与简介完整', '作品名称链接指向返回的作品'],
  person_details: ['档案分区与资料字段完整', '人物名称与链接与返回一致'],
  character_details: ['档案分区与资料字段完整', '角色名称与链接与返回一致'],
  episode_details: ['集号、标题与元信息与返回一致'],
  subject_characters: ['角色按主角、配角、闲角与其他分组', '立绘、名单行与标签形态正确'],
  person_characters: ['角色按分组渲染', '立绘、名单行与标签形态正确'],
  subject_persons: ['演职员按职位分组', '人名与返回数据一致'],
  episodes: ['章节网格数量与编号与返回一致'],
  calendar: ['放送表按星期分组', '放送卡数量与返回一致'],
  releases: ['资源卡按偏好展示版本', '底部版本总数与返回一致'],
  user_collections: ['收藏行数量与返回一致', '作品链接与返回一致'],
  person_search: ['人物砖数量与返回一致', '每块都链接到对应人物页'],
  character_search: ['角色砖数量与返回一致', '每块都链接到对应角色页']
};

/** 链接目标的中文名 */
function linkTarget(href: string): string {
  if (href.includes('anibt.net')) return '资源页';
  if (href.includes('/character/')) return '角色主页';
  if (href.includes('/person/')) return '人物主页';
  if (href.includes('/subject/')) return '作品页';
  if (href.includes('/user/')) return '作者主页';
  if (href.includes('/ep/')) return '章节页';
  return '目标页面';
}

/** 检查项标题：覆盖表优先，其次默认值 */
function copyOf(caseId: string, kind: RegressionCheckView['kind'], fallback: string): string {
  return CHECK_COPY[caseId + '#' + kind]?.title ?? fallback;
}

/** 视觉用例的场景键：`@` 之后的部分 */
function visualSceneKey(def: VisualCaseDef): string {
  const at = def.id.lastIndexOf('@');
  return at < 0 ? def.id : def.id.slice(at + 1);
}

/** 交互用例的场景键：模板用例键，长评固定 overflow，切换模板独立 */
function interactionSceneKey(item: InteractionCase): string {
  const alias = SCENE_ALIAS[item.id];
  if (alias !== undefined) return alias;
  if (item.id.startsWith('comment-toggle-')) return 'overflow';
  if (item.id === 'template-switch') return 'switch';
  const query = item.path.includes('?') ? item.path.slice(item.path.indexOf('?') + 1) : '';
  const key = new URLSearchParams(query).get('templateCase');
  return key ?? 'default';
}

/** 回放与真实请求的场景键：显式归并优先，其次按变体拆开 */
function replaySceneKey(item: InteractionCase): string {
  const alias = SCENE_ALIAS[item.id];
  if (alias !== undefined) return alias;
  const variant = item.steps.find(step => step.kind === 'component')?.variant;
  return variant === undefined ? (item.mode ?? 'sample') : (item.mode ?? 'sample') + '-' + variant;
}

/** 去掉用例标题里的模板前缀 */
function labelOf(item: InteractionCase): string {
  const prefix = item.template + ' · ';
  return item.label.startsWith(prefix) ? item.label.slice(prefix.length) : item.label;
}

/** 视觉断言检查项 */
function visualAssertCheck(def: VisualCaseDef): RegressionCheckView {
  const steps = CHECK_COPY[def.id + '#assertion']?.steps ?? [
    { action: '展示' + def.label, points: (def.assert ?? []).map(item => item.label) }
  ];
  return {
    id: def.id + '#assertion',
    kind: 'assertion',
    title: copyOf(def.id, 'assertion', def.title),
    source: 'sample',
    caseId: def.id,
    component: def.component,
    steps
  };
}

/** 视觉检查项 */
function visualShotCheck(def: VisualCaseDef): RegressionCheckView {
  return {
    id: def.id + '#visual',
    kind: 'visual',
    title: copyOf(def.id, 'visual', '画面与基线一致性'),
    source: 'sample',
    caseId: def.id,
    component: def.component,
    steps: [
      { action: '展示当前场景', points: ['页面内容完整渲染'] },
      { action: '对比本次运行图和基线图', points: ['文字、间距和布局与基线一致'] }
    ]
  };
}

/** 交互检查项步骤：链接、外部打开与通用动作各自给可复验步骤 */
function interactionSteps(item: InteractionCase): RegressionCheckStepView[] {
  const copy = CHECK_COPY[item.id + '#interaction']?.steps;
  if (copy !== undefined) return [...copy];
  const link = item.steps.find(step => step.kind === 'link');
  if (link !== undefined) {
    return [
      {
        action: link.href === null ? '检查链接入口' : '聚焦链接并按 Enter',
        points:
          link.href === null
            ? [item.note]
            : ['新标签页打开' + linkTarget(link.href) + '（' + link.href + '）']
      }
    ];
  }
  const popup = item.steps.find(step => step.kind === 'popup');
  if (popup !== undefined) {
    return [{ action: popup.label, points: [item.note, '新标签页地址：' + popup.urlContains] }];
  }
  return item.steps.map(step => ({ action: step.label, points: [item.note] }));
}

/** 交互检查项标题 */
function interactionTitle(item: InteractionCase): string {
  const copy = CHECK_COPY[item.id + '#interaction']?.title;
  if (copy !== undefined) return copy;
  const link = item.steps.find(step => step.kind === 'link');
  if (link !== undefined) {
    return link.href === null ? '缺少链接时不可跳转' : '键盘打开' + linkTarget(link.href);
  }
  return labelOf(item);
}

/** 回放与真实请求的断言检查项 */
function replayCheck(item: InteractionCase): RegressionCheckView {
  const variant = item.steps.find(step => step.kind === 'component')?.variant;
  const isLive = item.mode === 'live';
  const points = COMPONENT_POINTS[item.template as ToolResultKind] ?? [];
  return {
    id: item.id + '#assertion',
    kind: 'assertion',
    title: copyOf(item.id, 'assertion', isLive ? '核对真实请求返回内容' : '核对样本展示结果'),
    source: isLive ? 'live' : 'replay',
    caseId: item.id,
    steps:
      variant === 'empty' || variant === 'error'
        ? [{ action: labelOf(item), points: [item.note] }]
        : [
            {
              action: isLive ? '发起真实请求' : '加载固定样本',
              points: [...points, ...(isLive ? ['真实返回的实体 ID 与请求一致'] : [])]
            }
          ]
  };
}

/** 模板交互、用户流程的交互检查项 */
function interactionCheck(item: InteractionCase): RegressionCheckView {
  return {
    id: item.id + '#interaction',
    kind: 'interaction',
    title: interactionTitle(item),
    source: item.mode === 'flow' ? 'flow' : 'sample',
    caseId: item.id,
    steps: interactionSteps(item)
  };
}

/** 草稿场景：合并同一场景的多条用例时保留先到的文案 */
interface DraftScene {
  /** 模块类别 */
  moduleKind: RegressionModuleKind;
  /** 模块键 */
  moduleKey: string;
  /** 场景键 */
  sceneKey: string;
  /** 场景名 */
  label: string;
  /** 场景说明 */
  note: string;
  /** 数据来源 */
  sources: RegressionSource[];
  /** 检查项 */
  checks: RegressionCheckView[];
  /** 输入参数 */
  args: Record<string, unknown>;
  /** 示例图用例 */
  sceneCaseId?: string;
}

/** 场景 ID */
function sceneIdOf(kind: RegressionModuleKind, moduleKey: string, sceneKey: string): string {
  return kind + ':' + moduleKey + ':' + sceneKey;
}

/** 取或建一个草稿场景 */
function draftOf(
  drafts: Map<string, DraftScene>,
  kind: RegressionModuleKind,
  moduleKey: string,
  sceneKey: string,
  seed: {
    label: string;
    note: string;
    sources: readonly RegressionSource[];
    args: Record<string, unknown>;
    sceneCaseId?: string;
  }
): DraftScene {
  const id = sceneIdOf(kind, moduleKey, sceneKey);
  const found = drafts.get(id);
  if (found !== undefined) return found;
  const draft: DraftScene = {
    moduleKind: kind,
    moduleKey,
    sceneKey,
    label: SCENE_LABEL[id] ?? seed.label,
    note: seed.note,
    sources: [...seed.sources],
    checks: [],
    args: seed.args,
    ...(seed.sceneCaseId === undefined ? {} : { sceneCaseId: seed.sceneCaseId })
  };
  drafts.set(id, draft);
  return draft;
}

/** 把检查项挂到场景上，来源去重 */
function attach(draft: DraftScene, check: RegressionCheckView): void {
  if (draft.checks.some(item => item.id === check.id)) return;
  draft.checks.push(check);
  if (!draft.sources.includes(check.source)) draft.sources.push(check.source);
}

/** 一条视觉用例落成场景与检查项 */
function addVisual(
  drafts: Map<string, DraftScene>,
  def: VisualCaseDef,
  hasImage: (caseId: string) => boolean
): void {
  if (def.component === 'SelfCheck') return;
  const moduleKind: RegressionModuleKind = def.template === undefined ? 'component' : 'template';
  const moduleKey = def.template ?? def.kind;
  const sceneKey = SCENE_ALIAS[def.id] ?? visualSceneKey(def);
  const sceneCaseId = hasImage(def.id) ? def.id : undefined;
  const draft = draftOf(drafts, moduleKind, moduleKey, sceneKey, {
    label: def.label,
    note: def.note,
    sources: ['sample'],
    args: { case: def.case, ...(def.payload === undefined ? {} : { payload: def.payload }) },
    ...(sceneCaseId === undefined ? {} : { sceneCaseId })
  });
  if ((def.assert ?? []).length > 0) attach(draft, visualAssertCheck(def));
  if (def.shot !== 'none') attach(draft, visualShotCheck(def));
}

/** 一条交互用例落成场景与检查项 */
function addInteraction(
  drafts: Map<string, DraftScene>,
  item: InteractionCase,
  hasImage: (caseId: string) => boolean
): void {
  const sceneCaseId = hasImage(item.id) ? item.id : undefined;
  if (item.page) {
    const draft = draftOf(drafts, 'page', item.page, item.id, {
      label: item.label,
      note: item.note,
      sources: ['sample'],
      args: { path: item.path }
    });
    attach(draft, interactionCheck(item));
    return;
  }
  if (item.mode === 'flow') {
    const draft = draftOf(drafts, 'flow', item.id, item.id, {
      label: item.label,
      note: item.note,
      sources: ['flow'],
      args: { session: '独立内存会话' },
      ...(sceneCaseId === undefined ? {} : { sceneCaseId })
    });
    attach(draft, interactionCheck(item));
    return;
  }
  if (item.mode === 'replay' || item.mode === 'live') {
    const variant = item.steps.find(step => step.kind === 'component')?.variant;
    const label =
      variant !== undefined
        ? labelOf(item)
        : item.mode === 'live'
          ? '核对上游返回结果'
          : '正常结果';
    const draft = draftOf(drafts, 'component', item.template, replaySceneKey(item), {
      label,
      note: item.note,
      sources: [item.mode],
      args: { variant: variant ?? 'default' },
      ...(sceneCaseId === undefined ? {} : { sceneCaseId })
    });
    attach(draft, replayCheck(item));
    return;
  }
  if (item.id === 'template-switch') {
    const draft = draftOf(drafts, 'template', 'workbench', 'switch', {
      label: '工作台',
      note: item.note,
      sources: ['sample'],
      args: { template: 'workbench' },
      ...(sceneCaseId === undefined ? {} : { sceneCaseId })
    });
    attach(draft, interactionCheck(item));
    return;
  }
  const draft = draftOf(drafts, 'template', item.template, interactionSceneKey(item), {
    label: labelOf(item),
    note: item.note,
    sources: ['sample'],
    args: { template: item.template },
    ...(sceneCaseId === undefined ? {} : { sceneCaseId })
  });
  attach(draft, interactionCheck(item));
}

/** 把草稿场景收成公开视图 */
function toView(draft: DraftScene): RegressionScenarioView {
  const checks = [...draft.checks].sort(
    (left, right) => CHECK_ORDER.indexOf(left.kind) - CHECK_ORDER.indexOf(right.kind)
  );
  const sources = [...draft.sources].sort(
    (left, right) => SOURCE_ORDER.indexOf(left) - SOURCE_ORDER.indexOf(right)
  );
  const moduleId =
    draft.moduleKind === 'flow'
      ? 'flow:' + draft.moduleKey
      : draft.moduleKind + ':' + draft.moduleKey;
  return {
    id: sceneIdOf(draft.moduleKind, draft.moduleKey, draft.sceneKey),
    moduleId,
    moduleKind: draft.moduleKind,
    moduleKey: draft.moduleKey,
    label: draft.label,
    note: draft.note,
    sources,
    checks,
    ...(draft.sceneCaseId === undefined ? {} : { sceneCaseId: draft.sceneCaseId }),
    args: draft.args
  };
}

/** 全部场景：模板在前、组件其次、用户流程在后 */
export function buildScenarios(hasImage: (caseId: string) => boolean): RegressionScenarioView[] {
  const drafts = new Map<string, DraftScene>();
  for (const def of VISUAL_CASES) addVisual(drafts, def, hasImage);
  for (const item of INTERACTION_CASES) addInteraction(drafts, item, hasImage);
  return [...drafts.values()]
    .map(toView)
    .sort(
      (left, right) =>
        MODULE_ORDER.indexOf(left.moduleKind) - MODULE_ORDER.indexOf(right.moduleKind)
    );
}

/** 审计问题类别 */
export type ScenarioIssueKind =
  | 'unmapped'
  | 'unknown-module'
  | 'missing-case'
  | 'duplicate-case'
  | 'duplicate-id'
  | 'duplicate-check'
  | 'empty-check';

/** 一条审计问题 */
export interface ScenarioIssue {
  /** 问题类别 */
  kind: ScenarioIssueKind;
  /** 可读说明 */
  detail: string;
}

/** 审计输入 */
export interface ScenarioAuditInput {
  /** 待审计场景 */
  scenarios: readonly RegressionScenarioView[];
  /** 已知模板 id；省略时不校验模板注册表 */
  templates?: readonly string[];
}

/** 原始用例集合：不含自检 */
function knownCaseIds(): Set<string> {
  return new Set([
    ...INTERACTION_CASES.map(item => item.id),
    ...VISUAL_CASES.filter(def => def.component !== 'SelfCheck').map(def => def.id)
  ]);
}

/** 流程 ID 集合 */
function knownFlowIds(): Set<string> {
  return new Set(INTERACTION_CASES.filter(item => item.mode === 'flow').map(item => item.id));
}

/**
 * 审计场景映射。
 *
 * 覆盖原始用例集合、模块归属、引用有效性与重复映射；返回空数组表示通过。
 */
export function auditScenarios({ scenarios, templates }: ScenarioAuditInput): ScenarioIssue[] {
  const issues: ScenarioIssue[] = [];
  const cases = knownCaseIds();
  const flows = knownFlowIds();
  const components = new Set(Object.keys(REGRESSION_INPUTS));
  const templateSet = templates === undefined ? undefined : new Set(templates);
  const seenScene = new Set<string>();
  const seenCheck = new Set<string>();
  const caseScene = new Map<string, string>();
  for (const scene of scenarios) {
    if (seenScene.has(scene.id)) {
      issues.push({ kind: 'duplicate-id', detail: '场景 ID 重复：' + scene.id });
    }
    seenScene.add(scene.id);
    if (
      scene.moduleKind === 'page' &&
      !INTERACTION_CASES.some(item => item.page === scene.moduleKey)
    )
      issues.push({ kind: 'unknown-module', detail: '未知页面：' + scene.moduleKey });
    if (scene.moduleKind === 'component' && !components.has(scene.moduleKey)) {
      issues.push({
        kind: 'unknown-module',
        detail: '未知组件模块：' + scene.moduleKey + '（场景 ' + scene.id + '）'
      });
    }
    if (
      scene.moduleKind === 'template' &&
      scene.moduleKey !== 'workbench' &&
      templateSet !== undefined &&
      !templateSet.has(scene.moduleKey)
    ) {
      issues.push({
        kind: 'unknown-module',
        detail: '未知模板模块：' + scene.moduleKey + '（场景 ' + scene.id + '）'
      });
    }
    if (scene.moduleKind === 'flow' && !flows.has(scene.moduleKey)) {
      issues.push({
        kind: 'unknown-module',
        detail: '未知流程模块：' + scene.moduleKey + '（场景 ' + scene.id + '）'
      });
    }
    if (scene.checks.length === 0) {
      issues.push({ kind: 'empty-check', detail: '场景没有检查项：' + scene.id });
    }
    for (const check of scene.checks) {
      if (seenCheck.has(check.id)) {
        issues.push({ kind: 'duplicate-check', detail: '检查项 ID 重复：' + check.id });
      }
      seenCheck.add(check.id);
      if (!cases.has(check.caseId)) {
        issues.push({
          kind: 'missing-case',
          detail: '检查项引用了不存在的用例：' + check.caseId + '（场景 ' + scene.id + '）'
        });
        continue;
      }
      const owner = caseScene.get(check.caseId);
      if (owner !== undefined && owner !== scene.id) {
        issues.push({
          kind: 'duplicate-case',
          detail: '用例 ' + check.caseId + ' 同时映射到 ' + owner + ' 与 ' + scene.id
        });
      }
      caseScene.set(check.caseId, scene.id);
    }
  }
  for (const caseId of cases) {
    if (!caseScene.has(caseId)) {
      issues.push({ kind: 'unmapped', detail: '用例没有映射到场景：' + caseId });
    }
  }
  return issues;
}
