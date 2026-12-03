/**
 * 清洗历史会话里的旧展示标记
 *
 * 职责：删掉落盘会话中 `[[view:...]]` 标记行，只动 assistant 文本块。
 * 边界：不改其余字段；找不到目录或没有标记时原样跳过。
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** 旧标记：整行只有一个 view 标记，允许列表前缀 */
const LEGACY = /^\s*(?:[-*>]\s+|\d+[.)]\s+)?\[\[view:[^\]]*\]\]\s*$/u;

/** 披露块：历史工具结果里追加的旧契约与动态段，内容是过期的标记示例 */
const DISCLOSURE = /\n*<([a-z_]+)_(?:contract|note)>[\s\S]*?<\/\1_(?:contract|note)>/gu;

/** 旧展示段：历史系统提示词里的视图清单，语法已被替换 */
const SHOW_SECTIONS = /\n*<(?:view_catalog|result_view)>[\s\S]*?<\/(?:view_catalog|result_view)>/gu;

/** 清洗一段文本；没有标记时返回 null */
function cleanText(text, sections) {
  const lines = text.split("\n");
  const kept = lines.filter((line) => !LEGACY.test(line));
  let joined = kept.join("\n").replace(DISCLOSURE, "");
  if (sections) joined = joined.replace(SHOW_SECTIONS, "");
  if (kept.length === lines.length && joined === text) return null;
  return joined.replace(/\n{3,}/gu, "\n\n").replace(/^\n+|\n+$/gu, "");
}

/** 清洗一条消息的 content；没有变化时返回 null */
function cleanMessage(message) {
  if (message === null || typeof message !== "object") return null;
  const system = message.role === "system";
  if (!system && message.role !== "assistant" && message.role !== "toolResult") return null;
  let next = message;
  let changed = false;
  if (system && message.sections !== null && typeof message.sections === "object") {
    const sections = {};
    for (const [key, value] of Object.entries(message.sections)) {
      const text = typeof value === "string" ? cleanText(value, true) : null;
      sections[key] = text ?? value;
      if (text !== null) changed = true;
    }
    if (changed) next = { ...next, sections };
  }
  const content = next.content;
  if (typeof content === "string") {
    const text = cleanText(content, system);
    if (text === null) return changed ? next : null;
    return { ...next, content: text };
  }
  if (!Array.isArray(content)) return changed ? next : null;
  const parts = content.map((part) => {
    if (part === null || typeof part !== "object" || part.type !== "text") return part;
    if (typeof part.text !== "string") return part;
    const text = cleanText(part.text, system);
    if (text === null) return part;
    changed = true;
    return { ...part, text };
  });
  return changed ? { ...next, content: parts } : null;
}

const dir = process.argv[2]
  ?? join(process.env.LOCALAPPDATA ?? "", "MyBangumiAssistant-Pi", "pi", "sessions");

let files = 0;
let messages = 0;
for (const name of readdirSync(dir)) {
  if (!name.endsWith(".jsonl")) continue;
  const path = join(dir, name);
  const source = readFileSync(path, "utf8");
  const lines = source.split("\n");
  let touched = false;
  const next = lines.map((line) => {
    if (!line.trim()) return line;
    let entry;
    try { entry = JSON.parse(line); } catch { return line; }
    const message = cleanMessage(entry.message);
    if (message === null) return line;
    touched = true;
    messages += 1;
    return JSON.stringify({ ...entry, message });
  });
  if (!touched) continue;
  writeFileSync(path, next.join("\n"), "utf8");
  files += 1;
}

console.log(`清洗完成：${files} 个会话文件、${messages} 条消息。输出目录：${dir}`);
