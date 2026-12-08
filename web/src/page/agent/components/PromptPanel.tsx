/**
 * 提示词面板
 *
 * 职责：按选中项渲染注入时机与正文。
 * 边界：只读目录，不写文案，不判断注入。
 */
import type { ReactNode } from 'react';

import type { PromptCatalogView } from '../../../types/protocol';

/** 解析后的提示词条目 */
interface PromptEntry {
  /** 面包屑 */
  readonly crumb: string;
  /** 标签名 */
  readonly tag: string;
  /** 正文 */
  readonly text: string;
  /** 注入时机标题 */
  readonly label: string;
  /** 注入时机说明 */
  readonly note: string;
}

/** 解析选中项；目录为空时返回 undefined */
function resolve(catalog: PromptCatalogView, selected: string): PromptEntry | undefined {
  const [kind, rest] = selected.split(':');
  if (kind === 'system') {
    const section = catalog.system.find(item => String(item.order) === rest) ?? catalog.system[0];
    if (section === undefined) return undefined;
    return {
      crumb: '系统提示词',
      tag: section.tag,
      text: section.text,
      label: '每轮携带',
      note: '随每一次模型请求发送，不是只在对话开始时注入一次'
    };
  }
  if (kind === 'tool') {
    const section = catalog.tool.find(item => item.tool === rest) ?? catalog.tool[0];
    if (section === undefined) return undefined;
    return {
      crumb: `工具契约 / ${section.tool}`,
      tag: section.tag,
      text: section.text,
      label: `调用 ${section.tool} 成功后追加`,
      note: `拼到 ${section.tool} 的返回结果末尾，模型下一次请求才看到`
    };
  }
  const note = catalog.notes.find(item => item.tag === rest) ?? catalog.notes[0];
  if (note === undefined) return undefined;
  return {
    crumb: `动态段 / ${note.tool}`,
    tag: note.tag,
    text: note.sample,
    label: `${note.tool} 返回结果满足条件时追加`,
    note: `条件：${note.condition}`
  };
}

/** 提示词面板 */
export function PromptPanel({
  catalog,
  selected
}: {
  catalog: PromptCatalogView;
  selected: string;
}): ReactNode {
  const entry = resolve(catalog, selected);
  if (entry === undefined) return <p className="agentEmpty">宿主没有提供提示词目录。</p>;
  return (
    <div className="wrap">
      <div className="crumb">
        Prompt Stack <i>/</i> {entry.crumb}
      </div>
      <h1 className="prompt-tag">
        {entry.tag}
        <code>&lt;{entry.tag}&gt;</code>
      </h1>
      <div className="stage-line">
        <b>{entry.label}</b>
        <span>{entry.note}</span>
      </div>
      <article className="paper-card appCard">
        <pre className="paper">{entry.text}</pre>
      </article>
    </div>
  );
}
