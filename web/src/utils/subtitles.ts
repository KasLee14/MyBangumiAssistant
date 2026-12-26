/**
 * 本地字幕转换
 *
 * 职责：将常见 SRT 和 ASS 对白转换为 WebVTT。
 * 边界：只保留 ASS 时间和文本，不渲染样式和绘图。
 */

/** 转为标准时间戳 */
function assTime(input: string): string {
  const [hours, minutes, seconds, centis] = input.split(/[:.]/u);
  return [hours?.padStart(2, '0'), minutes, seconds].join(':') + '.' + centis + '0';
}

/** 读取一行 ASS 对白 */
function dialogue(line: string): string[] {
  const row =
    /^Dialogue:\s*[^,]*,(\d+:\d\d:\d\d\.\d\d),(\d+:\d\d:\d\d\.\d\d),(?:[^,]*,){6}(.*)$/iu.exec(
      line
    );
  if (!row?.[1] || !row[2] || !row[3] || /\\p[1-9]/u.test(row[3])) return [];
  const text = row[3]
    .replace(/\{[^}]*\}/gu, '')
    .replace(/\\[nN]/gu, '\n')
    .replace(/\\h/gu, ' ')
    .trim();
  return text ? [assTime(row[1]) + ' --> ' + assTime(row[2]) + '\n' + text] : [];
}

/** 生成浏览器可显示的字幕 */
export function webCaptions(input: string): string {
  const text = input.trim().replace(/\r\n?/gu, '\n');
  if (/^WEBVTT(?:\s|$)/u.test(text)) return text;
  const body = /^Dialogue:/imu.test(text)
    ? text.split('\n').flatMap(dialogue).join('\n\n')
    : text.replace(
        /^(\d{2}:\d\d:\d\d),(\d{3})\s+-->\s+(\d{2}:\d\d:\d\d),(\d{3})/gmu,
        '$1.$2 --> $3.$4'
      );
  if (!body.includes('-->')) throw new Error('未找到字幕时间轴');
  return 'WEBVTT\n\n' + body + '\n';
}
