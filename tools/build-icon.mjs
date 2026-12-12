/**
 * 应用图标构建
 *
 * 职责：从方形 PNG 生成 Windows ICO、开屏图标和 favicon。
 * 边界：只读取母版并写入图标产物，无需启动桌面窗口。
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { decodePng, encodePng } from '../bangumi/src/utils/web/visual/png.ts';

const ROOT = join(import.meta.dirname, '..');
const ICON_DIR = join(ROOT, 'assets', 'icon');
const WEB_PUBLIC = join(ROOT, 'web', 'public');
const ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
const WEB_ICONS = new Map([
  [64, 'favicon.png'],
  [256, 'app-icon.png']
]);

/** 在母版上裁圆角，再按每个输出像素覆盖的面积采样，透明部分不参与混色。 */
function renderIcon({ width, data }, size) {
  const scale = width / size;
  const radius = width * 0.23;
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    const top = y * scale;
    const bottom = (y + 1) * scale;
    for (let x = 0; x < size; x++) {
      const left = x * scale;
      const right = (x + 1) * scale;
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      for (let sy = Math.floor(top); sy < bottom; sy++) {
        const dy = Math.max(0, radius - Math.min(sy + 0.5, width - sy - 0.5));
        const overlapY = Math.min(sy + 1, bottom) - Math.max(sy, top);
        for (let sx = Math.floor(left); sx < right; sx++) {
          const dx = Math.max(0, radius - Math.min(sx + 0.5, width - sx - 0.5));
          if (dx * dx + dy * dy > radius * radius) continue;
          const src = (sy * width + sx) * 4;
          const overlapX = Math.min(sx + 1, right) - Math.max(sx, left);
          const weight = overlapX * overlapY * data[src + 3];
          alpha += weight;
          red += weight * data[src];
          green += weight * data[src + 1];
          blue += weight * data[src + 2];
        }
      }
      if (!alpha) continue;
      const dest = (y * size + x) * 4;
      pixels[dest] = red / alpha;
      pixels[dest + 1] = green / alpha;
      pixels[dest + 2] = blue / alpha;
      pixels[dest + 3] = alpha / (scale * scale);
    }
  }
  return encodePng({ width: size, height: size, data: pixels });
}

/**
 * 打包 ICO（PNG-in-ICO）。
 * ICONDIR 头 6 字节 + 每张 16 字节目录项 + 各张 PNG 原始字节；Windows Vista 起支持内嵌 PNG。
 */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  const bodies = [];
  let offset = 6 + images.length * 16;
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    // 256 及以上在 ICO 目录里记作 0
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // 调色板数
    entry.writeUInt8(0, 3); // 保留
    entry.writeUInt16LE(1, 4); // 颜色平面
    entry.writeUInt16LE(32, 6); // 位深
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(entry);
    bodies.push(data);
  }
  return Buffer.concat([header, ...entries, ...bodies]);
}

const master = decodePng(await readFile(join(ICON_DIR, 'app-icon.png')));
if (master.width !== master.height || master.width < Math.max(...ICO_SIZES)) {
  throw new Error('图标母版必须是边长至少 256 像素的正方形 PNG。');
}

const images = ICO_SIZES.map(size => ({ size, data: renderIcon(master, size) }));
await mkdir(WEB_PUBLIC, { recursive: true });
await writeFile(join(ICON_DIR, 'app-icon.ico'), buildIco(images));
for (const { size, data } of images) {
  const name = WEB_ICONS.get(size);
  if (name) await writeFile(join(WEB_PUBLIC, name), data);
}
console.log(
  `已生成 app-icon.ico（${ICO_SIZES.join('/')} px）和 ${[...WEB_ICONS.values()].join('、')}。`
);
