/**
 * 交互回归用例
 *
 * 职责：声明打开哪个页面、点哪里、期望地址或元素变成什么。
 * 边界：只放数据，点击与等待都在执行器。
 */
import { REGRESSION_INPUTS, RESULT_SPECS, type ToolResultKind } from '@bgm/contract';

import type { InteractionCase, InteractionStep } from './types.js';

/** 按公开结果登记两条独立路径 */
function component(
  kind: ToolResultKind,
  mode: 'live' | 'replay',
  variant?: Extract<InteractionStep, { kind: 'component' }>['variant']
): InteractionCase {
  const label =
    variant === undefined
      ? mode === 'live'
        ? '真实请求'
        : '样本回放'
      : {
          four: '四条卡片',
          five: '五条列表',
          fallback: '昵称回退、缺正文和截断',
          empty: '无结果',
          error: '请求失败'
        }[variant];
  const state = variant === 'empty' || variant === 'error' ? variant : 'default';
  return {
    id: [mode, kind, variant].filter(Boolean).join('-'),
    template: kind,
    mode,
    label: kind + ' · ' + label,
    rule: kind + '.' + (variant ?? 'render'),
    note: RESULT_SPECS[kind].tool + ' · ' + JSON.stringify(REGRESSION_INPUTS[kind]),
    path: '/test?tab=lab&kind=' + kind + '&case=' + state,
    steps: [{ kind: 'component', label, ...(variant ? { variant } : {}) }]
  };
}

/** 有真实会话成本，必须显式选择 */
function flow(id: string, label: string, steps: InteractionStep[]): InteractionCase {
  return {
    id,
    template: 'conversation',
    mode: 'flow',
    rule: id,
    label,
    note: '新会话，使用当前模型和真实工具，可能产生费用，结束后释放内存会话。',
    path: '/',
    steps
  };
}

/** 明确目标版本，避免不同季误命中 */
const search = {
  kind: 'turn',
  goal: 'search',
  input: '请用作品搜索查找 2009 年 TV 动画《轻音少女》，展示搜索结果。',
  label: '搜索结果命中原作并展示'
} as const;

/** 有链接时验证键盘打开，无链接时检查不可导航 */
const links: readonly [string, string, string | null][] = [
  ['character-groups', 'a[href="https://bgm.tv/character/201"]', 'https://bgm.tv/character/201'],
  ['staff-groups', '.vStaffName[href]', 'https://bgm.tv/person/302'],
  ['episode-grid', '.vEpBlockLink', null],
  ['airing', '.vCalLink', null],
  ['collection-rows', 'a[href="https://bgm.tv/subject/601"]', 'https://bgm.tv/subject/601'],
  ['comment-cards', '.vCmtAvatarLink', 'https://bgm.tv/user/demo1'],
  ['subject-detail', '.vDetailNameLink', 'https://bgm.tv/subject/1'],
  ['dossier', '.vDetailNameLink', 'https://bgm.tv/person/1'],
  ['episode-summary', '.vEpSumNameLink', 'https://bgm.tv/ep/3']
];

/** 回归清单 */
export const INTERACTION_CASES: readonly InteractionCase[] = [
  ...links.map(([template, selector, href]): InteractionCase => ({
    template,
    id: 'link-' + template,
    label: template + (href ? ' · 键盘打开链接' : ' · 缺少链接'),
    note: href ?? '无地址时不应提供可聚焦的导航入口',
    path: '/test?tab=template&template=' + template,
    steps: [
      {
        kind: 'link',
        label: href ? '聚焦并按 Enter，检查新标签地址' : '缺省地址不可跳转',
        selector,
        href
      }
    ]
  })),
  {
    template: 'release-rows',
    id: 'release-expand',
    label: '资源卡展开其他版本',
    note: '默认收起到两个版本，点开后可看到全部版本。',
    path: '/test?tab=template&template=release-rows',
    steps: [
      { kind: 'visible', selector: '.vRelToggle', label: '展开按钮可见' },
      { kind: 'click', selector: '.vRelToggle', label: '点击查看其他版本' },
      { kind: 'visible', selector: '.vRelRow:nth-child(4)', label: '第四个版本展开可见' }
    ]
  },
  ...Object.keys(REGRESSION_INPUTS).flatMap(key => [
    component(key as ToolResultKind, 'replay'),
    component(key as ToolResultKind, 'live')
  ]),
  component('subject_search', 'replay', 'four'),
  component('subject_search', 'replay', 'five'),
  component('subject_search', 'replay', 'empty'),
  component('subject_search', 'replay', 'error'),
  component('subject_comments', 'replay', 'fallback'),
  ...[1440, 860].map((width): InteractionCase => ({
    id: 'comment-toggle-' + width,
    template: 'comment-cards',
    width,
    label: '评论展开与收起 · ' + width + 'px',
    note: '长评独立展开，短评无按钮，键盘恢复。',
    path: '/test?tab=template&template=comment-cards&templateCase=overflow',
    steps: [
      { kind: 'comment', label: '初始两条折叠', expanded: false },
      { kind: 'click', selector: '.vCmtMore', label: '展开第一条' },
      { kind: 'comment', label: '正文完整且第二条仍折叠', expanded: true },
      { kind: 'press', selector: '.vCmtMore', key: 'Enter', label: '键盘收起' },
      { kind: 'comment', label: '恢复初始状态', expanded: false }
    ]
  })),
  flow('flow-search', '搜索并打开作品', [
    search,
    {
      kind: 'openResult',
      selector: 'a[href="https://bgm.tv/subject/1424"]',
      path: '/subject/1424',
      label: '打开命中的作品'
    }
  ]),
  flow('flow-follow', '追问详情和角色', [
    search,
    {
      kind: 'turn',
      goal: 'follow',
      input: '请继续查询这部作品的详情和主要角色，分别展示两组结果。',
      label: '详情与角色沿用上一轮作品 ID'
    }
  ]),
  flow('flow-comments', '查看评论和作者', [
    {
      kind: 'turn',
      goal: 'comments',
      input: '请查询作品 ID 1424 的公开评论，并展示评论列表。',
      label: '评论归属和作者一致'
    },
    {
      kind: 'openResult',
      selector: '.vCmtCardName[href]',
      path: '/user/',
      label: '打开首个可见作者主页'
    }
  ]),
  flow('flow-empty', '空结果后重新查询', [
    {
      kind: 'turn',
      goal: 'empty',
      input: '请按原关键词搜索作品 zzzNoSuchBgm928310zzz，不要替换关键词。',
      label: '空结果得到反馈'
    },
    search
  ]),
  flow('flow-calendar', '查询放送表', [
    {
      kind: 'turn',
      goal: 'calendar',
      input: '请用放送表工具展示本周一的动画放送表。',
      label: '展示放送安排'
    }
  ]),

  {
    id: 'template-switch',
    template: 'workbench',
    label: '模板切换',
    path: '/test?tab=template&template=tiles',
    steps: [
      {
        kind: 'click',
        selector: '[data-lab-template="character-groups"]',
        label: '点击角色分组'
      },
      { kind: 'url', contains: 'template=character-groups', label: '地址切到角色分组' },
      { kind: 'visible', selector: '.vCharGroup', label: '角色分组预览出现' }
    ],
    note: '站内切换模板：地址参数与预览同时更新。'
  },
  {
    id: 'tiles-link',
    template: 'tiles',
    label: '首块头像砖外链',
    path: '/test?tab=template&template=tiles',
    steps: [
      {
        kind: 'popup',
        selector: '.vTileLink',
        nth: 0,
        urlContains: 'https://bgm.tv/person/101',
        label: '点首块打开人物页'
      }
    ],
    note: '首块外链在新标签页打开，地址必须是角色 101 的人物页。'
  },
  {
    id: 'tiles-link-second',
    template: 'tiles',
    label: '第二块头像砖外链',
    path: '/test?tab=template&template=tiles',
    steps: [
      {
        kind: 'popup',
        selector: '.vTileLink',
        nth: 1,
        urlContains: 'https://bgm.tv/person/102',
        label: '点第二块打开人物页'
      }
    ],
    note: '第二块外链在新标签页打开，地址必须是角色 102 的人物页。'
  },
  {
    id: 'subject-card-link',
    template: 'subject-cards',
    label: '作品卡外链',
    path: '/test?tab=template&template=subject-cards&templateCase=cards-1',
    steps: [
      {
        kind: 'popup',
        selector: '.vCardLink',
        nth: 0,
        urlContains: 'https://bgm.tv/subject/1',
        label: '点作品卡打开作品页'
      }
    ],
    note: '外链在新标签页打开，地址必须是作品 1 的详情页。'
  }
];
