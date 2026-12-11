/**
 * 交互回归用例
 *
 * 职责：声明打开哪个页面、点哪里、期望地址或元素变成什么。
 * 边界：只放数据，点击与等待都在执行器。
 */
import type { InteractionCase } from './types.js';

/** 第一版：模板切换、两条头像砖外链、一条作品卡外链。 */
export const INTERACTION_CASES: readonly InteractionCase[] = [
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
