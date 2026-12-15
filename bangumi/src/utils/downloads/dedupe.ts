/**
 * 下载去重键
 *
 * 职责：从磁力与种子算 Info Hash，并给资源与剧集做稳定键。
 * 边界：只做纯计算；查 qB 与写记录在 service。
 */
import { createHash } from 'node:crypto';

import type { QbTorrentInfo } from '../qbittorrent/index.js';

/** Base32 字母表 */
const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';

/** bencode 读取器 */
class BencodeReader {
  /** 当前偏移 */
  private position = 0;

  constructor(private readonly bytes: Buffer) {}

  /** 当前字节 */
  peek(): number {
    return this.bytes[this.position] ?? -1;
  }

  /** 跳过一段值 */
  skipValue(): void {
    const byte = this.peek();
    if (byte === 0x69) {
      const end = this.bytes.indexOf(0x65, this.position);
      if (end < 0) throw new Error('bencode 整数未结束');
      this.position = end + 1;
      return;
    }
    if (byte === 0x6c || byte === 0x64) {
      this.position += 1;
      while (this.peek() !== 0x65) {
        if (this.peek() < 0) throw new Error('bencode 列表或字典未结束');
        this.skipValue();
      }
      this.position += 1;
      return;
    }
    this.readString();
  }

  /** 读一段字节串 */
  readString(): { raw: Buffer; text: string } {
    const colon = this.bytes.indexOf(0x3a, this.position);
    if (colon < 0) throw new Error('bencode 字节串缺少长度');
    const length = Number(this.bytes.subarray(this.position, colon).toString('ascii'));
    if (!Number.isInteger(length) || length < 0) throw new Error('bencode 字节串长度不合法');
    const start = colon + 1;
    const end = start + length;
    if (end > this.bytes.length) throw new Error('bencode 字节串越界');
    this.position = end;
    return { raw: this.bytes.subarray(start, end), text: this.bytes.toString('utf8', start, end) };
  }

  /** 顶层字典里的 info 值区间 */
  findInfo(): { start: number; end: number } | null {
    if (this.peek() !== 0x64) return null;
    this.position += 1;
    while (this.peek() !== 0x65) {
      if (this.peek() < 0) return null;
      const key = this.readString().text;
      if (key === 'info') {
        const start = this.position;
        this.skipValue();
        return { start, end: this.position };
      }
      this.skipValue();
    }
    return null;
  }
}

/** 把 Base32 的 btih 转成十六进制 */
export function normalizeInfoHash(value: string): string | null {
  const lower = value.trim().toLowerCase();
  if (/^[0-9a-f]{40}$/.test(lower)) return lower;
  if (!/^[a-z2-7]{32}$/.test(lower)) return null;
  let bits = 0;
  let valueBits = 0;
  const bytes: number[] = [];
  for (const character of lower) {
    valueBits = (valueBits << 5) | BASE32.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((valueBits >> bits) & 0xff);
    }
  }
  return Buffer.from(bytes).toString('hex');
}

/** 从磁力链接取 Info Hash */
export function infoHashOfMagnet(magnet: string): string | null {
  const match = /btih:([a-fA-F0-9]{40}|[A-Za-z2-7]{32})/.exec(magnet);
  return match?.[1] === undefined ? null : normalizeInfoHash(match[1]);
}

/** 从种子文件取 Info Hash：SHA-1 覆盖 info 字典原始字节 */
export function infoHashOfTorrent(torrent: Buffer): string | null {
  try {
    const span = new BencodeReader(torrent).findInfo();
    if (span === null) return null;
    return createHash('sha1').update(torrent.subarray(span.start, span.end)).digest('hex');
  } catch {
    return null;
  }
}

/** 把 qB 任务压成 hash 集合 */
export function hashSetOf(torrents: readonly QbTorrentInfo[]): Set<string> {
  return new Set(torrents.map(torrent => torrent.hash.toLowerCase()));
}

/** 剧集去重键：bgmId + 标准化集数 */
export function episodeKeyOf(bgmId: number, episodeNumber: number): string {
  return `${bgmId}:${episodeNumber}`;
}
