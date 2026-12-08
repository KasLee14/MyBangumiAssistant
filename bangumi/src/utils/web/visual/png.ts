/**
 * PNG 编解码
 *
 * 职责：解开 Chromium 截图（8 位 RGB/RGBA、非隔行）并写出差异图。
 * 边界：只支持截图会产出的那几种格式；其余格式直接报错，不猜。
 */
import { deflateSync, inflateSync } from 'node:zlib';

/** 一张已解开的位图：RGBA 逐像素，行优先。 */
export interface Bitmap {
  /** 宽 */
  readonly width: number;
  /** 高 */
  readonly height: number;
  /** RGBA 像素，长度是 width × height × 4 */
  readonly data: Uint8Array;
}

/** PNG 文件头固定 8 字节。 */
const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** 逐通道字节数：色彩类型 2 是 RGB，6 是 RGBA。 */
function channelsOf(colorType: number): number {
  if (colorType === 2) return 3;
  if (colorType === 6) return 4;
  throw new Error(`不支持的 PNG 色彩类型 ${colorType}：只认 2（RGB）与 6（RGBA）。`);
}

/** 反滤镜：把一行原始字节还原成像素字节。 */
function unfilter(
  type: number,
  line: Uint8Array,
  previous: Uint8Array,
  bpp: number,
  out: Uint8Array,
  offset: number
): void {
  for (let index = 0; index < line.length; index += 1) {
    const raw = line[index] ?? 0;
    const left = index >= bpp ? (out[offset + index - bpp] ?? 0) : 0;
    const up = previous[index] ?? 0;
    const upLeft = index >= bpp ? (previous[index - bpp] ?? 0) : 0;
    let value = raw;
    if (type === 1) value = (raw + left) & 0xff;
    else if (type === 2) value = (raw + up) & 0xff;
    else if (type === 3) value = (raw + ((left + up) >> 1)) & 0xff;
    else if (type === 4) {
      const base = left + up - upLeft;
      const dl = Math.abs(base - left);
      const du = Math.abs(base - up);
      const dul = Math.abs(base - upLeft);
      const pick = dl <= du && dl <= dul ? left : du <= dul ? up : upLeft;
      value = (raw + pick) & 0xff;
    } else if (type !== 0) {
      throw new Error(`不支持的 PNG 行滤镜 ${type}。`);
    }
    out[offset + index] = value;
  }
}

/** 解开一张 PNG。 */
export function decodePng(buffer: Buffer): Bitmap {
  if (!buffer.subarray(0, 8).equals(SIGNATURE)) throw new Error('不是 PNG：文件头不匹配。');
  let width = 0;
  let height = 0;
  let colorType = 0;
  let interlace = 0;
  let bitDepth = 0;
  const idat: Buffer[] = [];
  let offset = 8;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8] ?? 0;
      colorType = data[9] ?? 0;
      interlace = data[12] ?? 0;
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  if (width <= 0 || height <= 0) throw new Error('PNG 缺少有效的 IHDR。');
  if (bitDepth !== 8) throw new Error(`不支持的 PNG 位深 ${bitDepth}：只认 8。`);
  if (interlace !== 0) throw new Error('不支持隔行扫描的 PNG。');
  const channels = channelsOf(colorType);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = new Uint8Array(height * stride);
  for (let row = 0; row < height; row += 1) {
    const at = row * (stride + 1);
    const type = raw[at] ?? 0;
    const line = raw.subarray(at + 1, at + 1 + stride);
    const previous =
      row === 0 ? new Uint8Array(stride) : pixels.subarray((row - 1) * stride, row * stride);
    unfilter(type, line, previous, channels, pixels, row * stride);
  }
  if (channels === 4) return { width, height, data: pixels };
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    rgba[index * 4] = pixels[index * 3] ?? 0;
    rgba[index * 4 + 1] = pixels[index * 3 + 1] ?? 0;
    rgba[index * 4 + 2] = pixels[index * 3 + 2] ?? 0;
    rgba[index * 4 + 3] = 0xff;
  }
  return { width, height, data: rgba };
}

/** CRC32 查表，按字节预计算。 */
const CRC_TABLE = ((): Uint32Array => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1)
      value = (value & 1) !== 0 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[index] = value >>> 0;
  }
  return table;
})();

/** 算一段字节的 CRC32。 */
function crc32(bytes: Uint8Array): number {
  let value = 0xffffffff;
  for (const byte of bytes) value = (value >>> 8) ^ (CRC_TABLE[(value ^ byte) & 0xff] ?? 0);
  return (value ^ 0xffffffff) >>> 0;
}

/** 组一个 PNG 分块：长度 + 类型 + 正文 + CRC。 */
function chunk(type: string, body: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
  return Buffer.concat([head, body, crc]);
}

/** 把 RGBA 位图编成 PNG。 */
export function encodePng(bitmap: Bitmap): Buffer {
  const stride = bitmap.width * 4;
  const raw = Buffer.alloc((stride + 1) * bitmap.height);
  for (let row = 0; row < bitmap.height; row += 1) {
    raw[row * (stride + 1)] = 0;
    Buffer.from(bitmap.data.buffer, bitmap.data.byteOffset + row * stride, stride).copy(
      raw,
      row * (stride + 1) + 1
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(bitmap.width, 0);
  ihdr.writeUInt32BE(bitmap.height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}
