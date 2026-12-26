/**
 * 作品表格图片导出
 *
 * 职责：按行绘制封面、标题和作品名，末行居中。
 * 边界：图片只在本机生成，按行限制并发读取。
 */
import { readWorkCover } from '../../../../utils/api';
import type { WorkForm } from './forms';

/** 设置三列海报的尺寸和间距 */
const grid = { width: 1080, top: 96, cover: 348, height: 507, gap: 8, rowGap: 17, label: 47 };

/** 计算每行封面的位置，末行不足三张时居中 */
export function placement(index: number, count: number, plain: boolean) {
  const row = Math.floor(index / 3);
  const columns = Math.min(3, count - row * 3);
  const stride = grid.cover + grid.gap;
  return {
    x: (grid.width - columns * stride + grid.gap) / 2 + (index % 3) * stride,
    y: grid.top + row * (grid.height + grid.rowGap + (plain ? 0 : grid.label)),
    w: grid.cover,
    h: grid.height
  };
}

/** 按实测字宽折行，两行片名尽量均分 */
export function wrapName(
  value: string,
  width: number,
  measure: (text: string) => number
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const char of value) {
    if (line && measure(line + char) > width) {
      lines.push(line);
      line = '';
    }
    line += char;
  }
  if (line) lines.push(line);
  if (lines.length === 2) {
    const chars = Array.from(value);
    const mid = Math.ceil(chars.length / 2);
    const parts = [chars.slice(0, mid).join(''), chars.slice(mid).join('')];
    if (parts.every(part => measure(part) <= width)) return parts;
  }
  return lines;
}

/** 在封面左下角绘制随片名伸缩的白色胶囊 */
function drawName(ctx: CanvasRenderingContext2D, name: string, x: number, bottom: number): void {
  ctx.save();
  ctx.font = '550 21px "Noto Sans SC","Microsoft YaHei",sans-serif';
  const measure = (text: string) => ctx.measureText(text).width;
  const lines = wrapName(name, grid.cover - 74, measure);
  const width = Math.ceil(Math.max(...lines.map(measure))) + 30;
  const height = 38 + (lines.length - 1) * 27;
  const y = bottom - 15 - height;
  ctx.beginPath();
  ctx.roundRect(x + 14, y, width, height, height / 2);
  ctx.shadowColor = 'rgba(0,0,0,.28)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#111315';
  lines.forEach((line, i) => ctx.fillText(line, x + 14 + width / 2, y + 19 + i * 27));
  ctx.restore();
}

/** 等比铺满圆角封面，空格保留灰色占位 */
function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  pos: ReturnType<typeof placement>
): void {
  const { x, y, w, h } = pos;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 13);
  ctx.shadowColor = 'rgba(23,31,43,.21)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = img ? '#fff' : '#f6f5f6';
  ctx.fill();
  if (img) {
    ctx.shadowColor = 'transparent';
    ctx.clip();
    const scale = Math.max(w / img.width, h / img.height);
    const sw = w / scale,
      sh = h / scale;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  }
  ctx.restore();
}

/** 限定画布所需的标题和封面数据 */
interface Sheet {
  /** 表格标题 */
  title: string;
  /** 题目与封面 */
  items: { label: string; work: { name: string; image: string } | null }[];
}

/** 生成无操作控件的 PNG */
export async function renderForm(
  form: WorkForm,
  names: boolean,
  plain: boolean,
  signal: AbortSignal
): Promise<string> {
  const canvas = document.createElement('canvas');
  await paintForm(canvas, form, names, plain, signal, readWorkCover);
  const result = canvas.toDataURL('image/png');
  if (result === 'data:,') throw new Error('图片过长，请减少部分项目。');
  return result;
}

/** 共用缩略图与导出布局，导出时由宿主读取封面 */
export async function paintForm(
  canvas: HTMLCanvasElement,
  form: Sheet,
  names: boolean,
  plain: boolean,
  signal: AbortSignal,
  readCover?: typeof readWorkCover
): Promise<void> {
  const count = form.items.length;
  const last = placement(count - 1, count, plain);
  canvas.width = grid.width;
  canvas.height = last.y + last.h + (plain ? 0 : grid.label) + 19;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布。');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '650 48px "Noto Sans SC","Microsoft YaHei",sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = '#1c1e21';
  ctx.fillText(form.title, canvas.width / 2, 49, 970);
  ctx.letterSpacing = '0px';
  ctx.font = '700 25px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillStyle = '#161718';
  for (let start = 0; start < count; start += 3) {
    signal.throwIfAborted();
    const row = form.items.slice(start, start + 3);
    const images = await Promise.all(
      row.map(async ({ work }) => {
        if (!work) {
          if (plain && readCover) throw new Error('请先选满九部作品。');
          return null;
        }
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.src = readCover ? await readCover(work.image, signal) : work.image;
        try {
          await img.decode();
        } catch (error) {
          if (readCover) throw error;
          return null;
        }
        return img;
      })
    );
    signal.throwIfAborted();
    images.forEach((img, i) => {
      const { label, work } = row[i]!;
      const pos = placement(start + i, count, plain);
      drawCover(ctx, img, pos);
      const { x, y, w, h } = pos;
      if (!plain) ctx.fillText(label, x + w / 2, y + h + 28, w - 18);
      if (names && work?.name) drawName(ctx, work.name, x, y + h);
    });
  }
}
