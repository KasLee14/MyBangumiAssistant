/**
 * 图像比对
 *
 * 职责：按 YIQ 感知差逐像素比对两张截图，产出差异像素统计与差异图。
 * 边界：不判定用例成败；阈值与尺寸策略由调用方传入。
 */
import type { Bitmap } from './png.js';

/** YIQ 感知差的最大平方和；pixelmatch 用同一个常数。 */
const MAX_DELTA = 35215;

/** 相同处的暗化系数：压暗底色，让红点跳出来。 */
const DIM = 0.45;

/** 感知差超过这个亮度差才算「不同」，用于避免把抗锯齿抖动判成变化。 */
function deltaOf(left: Bitmap, right: Bitmap, leftAt: number, rightAt: number): number {
  const r1 = left.data[leftAt] ?? 0;
  const g1 = left.data[leftAt + 1] ?? 0;
  const b1 = left.data[leftAt + 2] ?? 0;
  const r2 = right.data[rightAt] ?? 0;
  const g2 = right.data[rightAt + 1] ?? 0;
  const b2 = right.data[rightAt + 2] ?? 0;
  if (r1 === r2 && g1 === g2 && b1 === b2) return 0;
  const y =
    r1 * 0.29889531 +
    g1 * 0.58662247 +
    b1 * 0.11448223 -
    (r2 * 0.29889531 + g2 * 0.58662247 + b2 * 0.11448223);
  const i =
    r1 * 0.59597799 -
    g1 * 0.2741761 -
    b1 * 0.32180189 -
    (r2 * 0.59597799 - g2 * 0.2741761 - b2 * 0.32180189);
  const q =
    r1 * 0.21147017 -
    g1 * 0.52261711 +
    b1 * 0.31114694 -
    (r2 * 0.21147017 - g2 * 0.52261711 + b2 * 0.31114694);
  return 0.5053 * y * y + 0.299 * i * i + 0.1957 * q * q;
}

/** 比对结果：差异统计与差异图。 */
export interface DiffResult {
  /** 差异像素数 */
  readonly diffPixels: number;
  /** 差异像素占比较像素的比例 */
  readonly diffRatio: number;
  /** 参与比较的区域宽 */
  readonly width: number;
  /** 参与比较的区域高 */
  readonly height: number;
  /** 差异图：相同处为基线图的灰度，不同处为红色 */
  readonly image: Bitmap;
}

/** 逐像素比对；尺寸不同时按交集比较，差额由调用方决定是否判失败。 */
export function diffBitmaps(baseline: Bitmap, actual: Bitmap, pixel: number): DiffResult {
  const width = Math.min(baseline.width, actual.width);
  const height = Math.min(baseline.height, actual.height);
  const limit = MAX_DELTA * pixel * pixel;
  const data = new Uint8Array(width * height * 4);
  let diffPixels = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const leftAt = (y * baseline.width + x) * 4;
      const rightAt = (y * actual.width + x) * 4;
      const out = (y * width + x) * 4;
      const delta = deltaOf(baseline, actual, leftAt, rightAt);
      if (delta > limit) {
        diffPixels += 1;
        data[out] = 0xff;
        data[out + 1] = 0x2d;
        data[out + 2] = 0x2d;
        data[out + 3] = 0xff;
        continue;
      }
      const gray =
        (baseline.data[leftAt] ?? 0) * 0.299 +
        (baseline.data[leftAt + 1] ?? 0) * 0.587 +
        (baseline.data[leftAt + 2] ?? 0) * 0.114;
      data[out] = Math.min(0xff, Math.round(gray * DIM));
      data[out + 1] = data[out] ?? 0;
      data[out + 2] = data[out] ?? 0;
      data[out + 3] = 0xff;
    }
  }
  const total = width * height;
  if (diffPixels === 0) brighten(data);
  return {
    diffPixels,
    diffRatio: total === 0 ? 0 : diffPixels / total,
    width,
    height,
    image: { width, height, data }
  };
}

/** 没有差异时把灰色提回原亮度：这张图要能当基准图看 */
function brighten(data: Uint8Array): void {
  for (let at = 0; at < data.length; at += 4) {
    const light = Math.min(0xff, Math.round((data[at] ?? 0) / DIM));
    data[at] = light;
    data[at + 1] = light;
    data[at + 2] = light;
  }
}
