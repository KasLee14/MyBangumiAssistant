/**
 * 作品填表规则测试
 *
 * 职责：覆盖草稿隔离、固定预设、编辑、匹配与导出布局。
 * 边界：只用内存样本，不读取真实收藏或调用网络。
 */
import { describe, expect, it } from 'vitest';

import type { NineWork } from '../../../../types/protocol';
import { chooseWork } from './board';
import { changeStructure, draftKey, presets, restoreForm } from './forms';
import { placement, wrapName } from './render';

/** 创建不同作品的公开样本 */
function work(id: number, name: string): NineWork {
  return {
    id,
    name,
    original: name,
    date: '2025',
    image: 'https://lain.bgm.tv/r/400/pic/cover/l/ab/cd/' + id + '_x.jpg'
  };
}

/** 定位自定义模板 */
const custom = presets.find(t => t.key === 'custom')!;

/** 区分同名和相邻条目 */
const first = work(100, '轻音少女！');
/** 标记第二格 */
const second = work(101, '白箱');

describe('填表草稿与身份', () => {
  it('旧九宫格保留顺序，非法封面与重复身份不进入作品表', () => {
    const nine = presets.find(t => t.key === 'nine')!;
    const form = restoreForm(nine, [
      null,
      first,
      first,
      { ...second, image: 'https://example.org/x' },
      second
    ]);
    expect(form.items.map(t => t.work?.id ?? null)).toEqual([
      null,
      100,
      null,
      null,
      101,
      null,
      null,
      null,
      null
    ]);
    expect(draftKey('nine', 'anime')).toBe('bgm:nine:standalone');
    expect(
      new Set([draftKey('nine', 'anime'), draftKey('nine', 'manga'), draftKey('custom', 'anime')])
        .size
    ).toBe(3);
  });
  it.each(presets.filter(t => t.key !== 'custom'))(
    '$name 禁止增删改，忽略草稿里的伪造题目',
    preset => {
      const form = restoreForm(preset, { title: '覆盖', items: [{ label: '覆盖', work: first }] });
      expect(form.title).toBe(preset.name);
      expect(form.items).toHaveLength(preset.key === 'award' ? 6 : 9);
      expect(form.items[0]?.label).not.toBe('覆盖');
      expect(form.items[0]?.work).toBe(first);
      for (const action of [
        { kind: 'add' },
        { kind: 'remove', id: 1 },
        { kind: 'rename', id: 1, value: '改题' },
        { kind: 'rename', id: 'title', value: '改标题' }
      ] as const)
        expect(changeStructure(preset, form, action)).toBe(form);
    }
  );
  it('同名题目按标识改名，删除前项后保留后项封面且至少有一项', () => {
    const old = restoreForm(custom, {
      title: '我的',
      items: [
        { label: '好看', work: first },
        { label: '好看', work: second }
      ]
    });
    const next = changeStructure(custom, old, { kind: 'rename', id: 2, value: ' 新题 ' });
    expect(next.items[1]).toEqual({ id: 2, label: '新题', work: second });
    expect(old.items[1]?.label).toBe('好看');
    const one = changeStructure(custom, next, { kind: 'remove', id: 1 });
    expect(one.items).toEqual([next.items[1]]);
    expect(changeStructure(custom, one, { kind: 'remove', id: 2 })).toBe(one);
    expect(changeStructure(custom, one, { kind: 'rename', id: 'title', value: '  ' })).toBe(one);
    const two = changeStructure(custom, one, { kind: 'add' });
    expect(two.items[1]).toEqual({ id: 3, label: '第 2 项', work: null });
  });
  it('按字宽折行且保留全部片名', () => {
    const lines = wrapName('星空🌙ABC', 20, text => Array.from(text).length * 10);
    expect(lines).toEqual(['星空', '🌙A', 'BC']);
  });
  it('双行胶囊均分片名且保留完整字符', () => {
    expect(wrapName('星空🌙ABC', 5, text => Array.from(text).length)).toEqual(['星空🌙', 'ABC']);
  });
  it('紧凑封面下方只为题目预留高度', () => {
    expect(placement(0, 9, false)).toEqual({ x: 10, y: 96, w: 348, h: 507 });
    expect(placement(3, 9, false).y).toBe(667);
    expect(placement(8, 9, true)).toEqual({ x: 722, y: 1144, w: 348, h: 507 });
  });
  it('末行不足三张时居中', () => {
    expect([3, 4].map(i => placement(i, 5, false).x)).toEqual([188, 544]);
    expect(placement(3, 4, false).x).toBe(366);
  });
});
describe('作品选择', () => {
  it('重复选中执行互换，移除只影响目标', () => {
    const slots = [first, second, null];
    expect(chooseWork(slots, 0, second)).toEqual([second, first, null]);
    expect(chooseWork(slots, 1, null)).toEqual([first, null, null]);
    expect(slots).toEqual([first, second, null]);
  });
});
