/**
 * 工具成品预览
 *
 * 职责：用导出排版绘制入口样表与当前草稿。
 * 边界：直接展示封面，不读取画布像素或写入草稿。
 */
import { useEffect, useRef, type ReactNode } from 'react';

import type { Preset, ToolKey, WorkForm } from './forms';
import { paintForm } from './render';

/** 按预设排列成品示例，图片来自本地封面目录 */
const samples = {
  nine: [
    ['265_Z5Uou', '新世纪福音战士'],
    ['400602_ZI8Y9', '葬送的芙莉莲'],
    ['10380_YwP4R', '命运石之门'],
    ['328609_2EHLJ', '孤独摇滚！'],
    ['10639_w4sHs', 'Fate/Zero'],
    ['29648_LOcOx', '中二病也要谈恋爱！'],
    ['1671_vQ2W9', '化物语'],
    ['373267_ffBO8', '间谍过家家 第2部分'],
    ['277554_z999u', '无职转生～到了异世界就拿出真本事～']
  ],
  taste: [
    ['23686_e36x9', '刀剑神域'],
    ['183878_Fef1o', '紫罗兰永恒花园'],
    ['296739_6U6Hg', '冰海战记 第二季'],
    ['909_e5zhk', '龙与虎'],
    ['262897_d3555', '摇曳露营△ 第二季'],
    ['10440_8HP6O', '我们仍未知道那天所看见的花的名字。'],
    ['185792_YmcaM', '小魔女学园'],
    ['253_jJJj9', '星际牛仔'],
    ['329114_mB55b', '想要成为影之实力者！']
  ],
  award: [
    ['395378_jztpO', '迷宫饭'],
    ['372010_KBWk9', '狼与香辛料 行商邂逅贤狼'],
    ['443428_FIhFu', '【我推的孩子】 第二季'],
    ['431767_bX7FZ', '少女乐队的呐喊'],
    ['448478_47IsZ', '失忆投捕'],
    ['464376_NsZRw', '败犬女主太多了！']
  ],
  custom: [
    ['1424_q8FMQ', '轻音少女'],
    ['4019_f34f4', '四叠半神话大系'],
    ['24790_4wdXB', '男子高中生的日常']
  ]
} satisfies Record<ToolKey, [string, string][]>;

/** 显示工具样表或当前编辑内容 */
export function ToolArt({
  preset,
  form,
  names = true
}: {
  preset: Preset;
  form?: WorkForm;
  names?: boolean;
}): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const controller = new AbortController();
    const hasDraft =
      form &&
      (form.title !== preset.title ||
        form.items.length !== preset.labels.length ||
        form.items.some((item, i) => item.work !== null || item.label !== preset.labels[i]));
    const sheet = hasDraft
      ? form
      : {
          title: preset.title,
          items: samples[preset.key].map(([cover, name], index) => ({
            label: preset.labels[index] ?? '',
            work: { name, image: '/tool-covers/' + cover + '.jpg' }
          }))
        };
    void paintForm(canvas, sheet, names, preset.key === 'nine', controller.signal).catch(error => {
      if (!controller.signal.aborted) console.error('工具预览绘制失败', error);
    });
    return () => controller.abort();
  }, [preset, form, names]);
  return (
    <span className="sampleArt" aria-hidden="true">
      <canvas ref={ref} className="samplePaper" />
    </span>
  );
}
