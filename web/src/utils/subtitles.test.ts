/**
 * 字幕转换断言
 *
 * 职责：核对时间轴、换行与 ASS 文本。
 * 边界：不读本地文件。
 */
import { describe, expect, it } from 'vitest';

import { webCaptions } from './subtitles';

describe('外挂字幕', () => {
  it('保留 VTT 并规范 SRT 的时间轴', () => {
    const vtt = 'WEBVTT\n\n1\n00:00:05.123 --> 00:00:08.456\n台词';
    expect(webCaptions('\uFEFF' + vtt)).toBe(vtt);
    expect(webCaptions('1\r\n00:00:05,123 --> 00:00:08,456\r\n台词').trim()).toBe(vtt);
  });
  it('提取 ASS 对白、去样式并保留逗号与换行', () => {
    expect(
      webCaptions(
        '[Events]\nDialogue: 0,0:00:01.50,0:00:03.20,Default,,0,0,0,,{\\i1}你好,世界\\N下一行'
      )
    ).toContain('00:00:01.500 --> 00:00:03.200\n你好,世界\n下一行');
    expect(() => webCaptions('损坏的文件')).toThrow();
  });
});
