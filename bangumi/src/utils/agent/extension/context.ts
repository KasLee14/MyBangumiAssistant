/**
 * 模型上下文投影
 *
 * 职责：精简查询结果和历史摘要，保留工具调用配对与当轮披露。
 * 边界：仅替换发往模型的副本，不修改会话与展示数据。
 */
import type { AgentMessage } from '@earendil-works/pi-agent-core';

import { RESULT_SPECS } from '@bgm/contract';
import type { SubjectSummary, ToolResultKind, ToolResultOf } from '@bgm/contract';

type ToolResult = { [K in ToolResultKind]: ToolResultOf<K> }[ToolResultKind];

/** 列表共用列名，省去每行重复的对象键。 */
function subjects(rows: SubjectSummary[]) {
  return {
    columns: [
      'id',
      '名称',
      '原名',
      'type',
      'date',
      'score',
      'rank',
      'ratingCount',
      '集数',
      '卷数',
      '关系或职位',
      '部分标签',
      '平台'
    ],
    rows: rows.map(s => [
      s.id,
      s.nameCn || s.name,
      s.nameCn ? s.name : null,
      s.type,
      s.date,
      s.score,
      s.rank,
      s.ratingCount,
      s.totalEpisodes,
      s.totalVolumes,
      s.relation ?? s.staff,
      s.tags?.slice(0, 4),
      s.platform
    ])
  };
}

/** 旧结果只保留可追问的定位信息，不假装是完整列表。 */
function project(value: ToolResult, history: boolean): unknown {
  if (history && 'data' in value && Array.isArray(value.data)) {
    const { data, ...meta } = value;
    const rows = data as Record<string, unknown>[];
    const ids = rows.map(item => item.id ?? item.subjectId);
    const sample = rows.slice(0, 5).map(item => {
      const subject =
        item.subject && typeof item.subject === 'object'
          ? (item.subject as Record<string, unknown>)
          : item;
      return [item.id ?? item.subjectId, subject.nameCn || subject.name, item.personalRating];
    });
    return { ...meta, historySummary: true, returned: rows.length, ids, sample };
  }
  switch (value.kind) {
    case 'releases':
      return history
        ? {
            kind: value.kind,
            historySummary: true,
            bgmId: value.bgmId,
            title: value.title,
            state: value.state,
            releaseIds: value.releases.map(r => r.releaseId)
          }
        : value;
    case 'user_collections': {
      const { data, ...meta } = value;
      return {
        ...meta,
        columns: [
          'subjectId',
          '名称',
          '状态',
          '个人评分',
          '进度',
          '卷',
          '更新时间',
          '个人标签',
          '短评'
        ],
        rows: data.map(r => [
          r.subjectId,
          'name' in r.subject ? r.subject.nameCn || r.subject.name : null,
          r.collectionStatus,
          r.personalRating,
          r.epStatus,
          r.volStatus,
          r.updatedAt,
          r.personalTags,
          r.comment
        ])
      };
    }
    case 'calendar':
      return {
        ...value,
        historySummary: history,
        days: value.days.map(({ subjects: items, ...day }) => ({
          ...day,
          columns: ['id', '名称', 'date', 'score', 'rank'],
          rows: (history ? items.slice(0, 2) : items).map(s => [
            s.id,
            s.nameCn || s.name,
            s.date,
            s.score,
            s.rank
          ])
        }))
      };
    case 'subject_search':
    case 'subject_browse':
    case 'subject_relations': {
      const { data, ...meta } = value;
      return { ...meta, ...subjects(data) };
    }
    case 'subject_details':
    case 'person_details':
    case 'character_details':
    case 'episode_details':
      return history
        ? {
            kind: value.kind,
            historySummary: true,
            id: value.data.id,
            name: ('nameCn' in value.data && value.data.nameCn) || value.data.name
          }
        : value;
    default:
      return value;
  }
}

/** 提取模型可用的结果文本，未知信封或错误原样交还。 */
export function modelContext(messages: AgentMessage[]): AgentMessage[] {
  const current = messages.findLastIndex(m => m.role === 'user');
  return messages.map((message, index) => {
    if (message.role !== 'toolResult' || message.isError || message.content.length !== 1)
      return message;
    const part = message.content[0];
    if (part?.type !== 'text' || !part.text.startsWith('{"value":')) return message;
    const history = index < current;
    const split = part.text.indexOf('\n');
    try {
      const envelope = JSON.parse(split < 0 ? part.text : part.text.slice(0, split)) as {
        value: ToolResult;
        cached?: boolean;
      };
      if (!envelope.value?.kind || !Object.hasOwn(RESULT_SPECS, envelope.value.kind))
        return message;
      const value = project(envelope.value, history);
      const text = JSON.stringify({ ...envelope, value }, (key, item: unknown) => {
        if (key === 'magnet') return item !== null;
        if (key === 'image' || key === 'images' || key === 'avatar') return undefined;
        if (
          key === 'url' &&
          typeof item === 'string' &&
          item.startsWith('https://bgm.tv/') &&
          envelope.value.kind !== 'subject_comments'
        )
          return undefined;
        if (item === null && key !== 'nextOffset') return undefined;
        return item;
      });
      const suffix = history || split < 0 ? '' : part.text.slice(split);
      if (!history && text.length + suffix.length >= part.text.length) return message;
      return { ...message, content: [{ type: 'text' as const, text: text + suffix }] };
    } catch {
      return message;
    }
  });
}
