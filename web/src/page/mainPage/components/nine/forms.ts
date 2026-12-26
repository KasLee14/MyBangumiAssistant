/**
 * 作品表格与预设
 *
 * 职责：统一管理条目标识、编辑约束和草稿恢复。
 * 边界：固定表仅恢复作品，不从草稿读取标题和项数。
 */
import type { NineWork, WorkMedium } from '../../../../types/protocol';

/** 列出四种表格 */
export type ToolKey = 'nine' | 'taste' | 'award' | 'custom';

/** 规定表格结构 */
export interface Preset {
  /** 工具键 */
  key: ToolKey;
  /** 入口名称 */
  name: string;
  /** 默认标题 */
  title: string;
  /** 题目列表 */
  labels: readonly string[];
}

/** 统一定义工具入口和表格题目 */
export const presets: readonly Preset[] = [
  {
    key: 'nine',
    name: '构成我的九部作品',
    title: '构成我的九部作品',
    labels: Array<string>(9).fill('')
  },
  {
    key: 'taste',
    name: '动画生涯个人喜好表',
    title: '动画生涯个人喜好表',
    labels: [
      '入坑作',
      '最爱的一部',
      '最想安利',
      '最想重看',
      '最治愈',
      '最催泪',
      '最爱画风',
      '最爱配乐',
      '最意外的惊喜'
    ]
  },
  {
    key: 'award',
    name: '年度动画大赏',
    title: '年度动画大赏',
    labels: ['年度最佳', '最佳剧情', '最佳作画', '最佳音乐', '最热血', '最大惊喜']
  },
  {
    key: 'custom',
    name: '自定义填表',
    title: '我的周末片单',
    labels: ['假日首选', '适合二刷', '推荐给朋友']
  }
];

/** 固定题目与作品的对应关系 */
export interface FormItem {
  /** 行内标识 */
  id: number;
  /** 小标题 */
  label: string;
  /** 已选作品 */
  work: NineWork | null;
}

/** 保存标题和有序条目 */
export interface WorkForm {
  /** 表格标题 */
  title: string;
  /** 表格项 */
  items: FormItem[];
}

/** 隔离工具与媒介，沿用旧动画草稿键 */
export function draftKey(tool: ToolKey, medium: WorkMedium): string {
  return tool === 'nine' && medium === 'anime'
    ? 'bgm:nine:standalone'
    : 'bgm:form:' + tool + ':' + medium + ':standalone';
}

/** 判断草稿中的作品是否可安全展示 */
function isWork(x: unknown): x is NineWork {
  return (
    typeof x === 'object' &&
    x !== null &&
    'id' in x &&
    Number.isInteger(x.id) &&
    'image' in x &&
    typeof x.image === 'string' &&
    x.image.startsWith('https://lain.bgm.tv/') &&
    'name' in x &&
    typeof x.name === 'string' &&
    'date' in x &&
    typeof x.date === 'string' &&
    'original' in x &&
    typeof x.original === 'string'
  );
}

/** 读取非空题目 */
function validTitle(x: unknown, max: number): x is string {
  return typeof x === 'string' && x.trim().length > 0 && x.length <= max;
}

/** 从本地快照恢复表格，兼容旧九格数组 */
export function restoreForm(preset: Preset, raw: unknown): WorkForm {
  const editable = preset.key === 'custom';
  const saved =
    raw && typeof raw === 'object' && 'items' in raw && Array.isArray(raw.items) ? raw : null;
  const rows: unknown[] = saved
    ? (saved.items as unknown[])
    : preset.key === 'nine' && Array.isArray(raw)
      ? raw.map((work: unknown) => ({ work }))
      : [];
  const title =
    editable && saved && 'title' in saved && validTitle(saved.title, 32)
      ? saved.title
      : preset.title;
  const labels =
    editable && rows.length
      ? rows.map((row, i) =>
          row && typeof row === 'object' && 'label' in row && validTitle(row.label, 14)
            ? row.label
            : '第 ' + (i + 1) + ' 项'
        )
      : preset.labels;
  const seen = new Set<number>();
  const items = labels.map((label, i) => {
    const row = rows[i];
    const work =
      row && typeof row === 'object' && 'work' in row && isWork(row.work) && !seen.has(row.work.id)
        ? row.work
        : null;
    if (work) seen.add(work.id);
    return { id: i + 1, label, work };
  });
  return { title, items };
}

/** 描述可撤回的结构编辑 */
export type StructureChange =
  | { kind: 'rename'; id: number | 'title'; value: string }
  | { kind: 'add' }
  | { kind: 'remove'; id: number };

/** 仅允许自定义表修改题目和数量 */
export function changeStructure(preset: Preset, form: WorkForm, change: StructureChange): WorkForm {
  if (preset.key !== 'custom') return form;
  const { items } = form;
  if (change.kind === 'add') {
    const id = (items.at(-1)?.id ?? 0) + 1;
    return {
      ...form,
      items: [...items, { id, label: '第 ' + (items.length + 1) + ' 项', work: null }]
    };
  }
  if (change.kind === 'remove') {
    if (items.length <= 1 || !items.some(t => t.id === change.id)) return form;
    return { ...form, items: items.filter(t => t.id !== change.id) };
  }
  const value = change.value.trim();
  if (change.id === 'title')
    return validTitle(value, 32) && value !== form.title ? { ...form, title: value } : form;
  if (!validTitle(value, 14) || !items.some(t => t.id === change.id && t.label !== value))
    return form;
  return { ...form, items: items.map(t => (t.id === change.id ? { ...t, label: value } : t)) };
}
