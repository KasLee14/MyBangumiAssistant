/**
 * 卡片实验室页面
 *
 * 职责：装配列表、预览与字段表单，并维护草稿。
 * 边界：不做载荷转换，转换在 labDraft。
 */
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import generated from '../../components/content/content-cards.generated.json';
import type { ContentKind } from '../../types/content';
import { LabCardList } from './components/LabCardList';
import { LabFieldForm } from './components/LabFieldForm';
import { LabPreview } from './components/LabPreview';
import {
  draftFromPayload, draftOf, parseRawJson, payloadOf, prettyJson, withOmitted, withValue,
} from '../../utils/labDraft';
import type { LabCard, LabDraft } from '../../types/lab';

/** 生成物里的卡片元数据 */
const LAB_CARDS: readonly LabCard[] = (generated as unknown as { cards: LabCard[] }).cards;
/** 默认选中的 kind */
const INITIAL_KIND: ContentKind = LAB_CARDS[0]?.kind ?? 'Callout';

/** 边界状态定义 */
interface LabCase {
  /** 状态标识 */
  readonly key: string;
  /** 状态中文名 */
  readonly label: string;
  /** 生成对应草稿 */
  readonly build: (card: LabCard) => LabDraft;
}

/** 内置边界状态 */
const CASES: readonly LabCase[] = [
  { key: 'default', label: '默认', build: card => draftOf(card) },
  {
    key: 'empty',
    label: '空载荷',
    build: card => {
      let draft = draftOf(card);
      for (const field of card.fields) draft = withValue(draft, field.key, '');
      return draft;
    },
  },
  {
    key: 'missing',
    label: '缺必填',
    build: card => {
      let draft = draftOf(card);
      for (const field of card.fields) if (field.required) draft = withValue(draft, field.key, '');
      return draft;
    },
  },
  {
    key: 'invalid',
    label: '类型错误',
    build: card => {
      let draft = draftOf(card);
      for (const field of card.fields) {
        if (field.kind === 'number') draft = withValue(draft, field.key, '不是数字');
        else if (field.kind === 'json' || field.kind === 'list') draft = withValue(draft, field.key, '"一个字符串"');
      }
      return draft;
    },
  },
];

/** 过滤出该 kind 有意义的状态 */
function casesOf(card: LabCard): readonly LabCase[] {
  return CASES.filter(item => {
    if (item.key === 'missing') return card.fields.some(field => field.required);
    if (item.key === 'invalid') {
      return card.fields.some(field => field.kind === 'number' || field.kind === 'json' || field.kind === 'list');
    }
    return true;
  });
}

/** 按 kind 取卡片 */
function cardOf(kind: ContentKind): LabCard {
  const found = LAB_CARDS.find(card => card.kind === kind);
  const first = LAB_CARDS[0];
  if (found !== undefined) return found;
  if (first === undefined) throw new Error('content-cards.generated.json 里一张卡片都没有。');
  return first;
}

/** 卡片实验室 */
export function LabPage(): ReactNode {
  const [kind, setKind] = useState<ContentKind>(INITIAL_KIND);
  const [draft, setDraft] = useState<LabDraft>(() => draftOf(cardOf(INITIAL_KIND)));
  const [caseKey, setCaseKey] = useState<string>('default');
  const [rawText, setRawText] = useState<string | null>(null);
  const [remount, setRemount] = useState(0);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | null>(null);

  const card = cardOf(kind);
  const caseList = useMemo(() => casesOf(card), [card]);
  const currentCase = caseList.find(item => item.key === caseKey) ?? caseList[0];

  const composed = useMemo(() => payloadOf(card, draft), [card, draft]);
  const raw = useMemo(() => (rawText === null ? null : parseRawJson(rawText)), [rawText]);

  const view = useMemo((): { payload: unknown; problem: string | null; fieldErrors: Readonly<Record<string, string>> } => {
    if (raw !== null) {
      return raw.ok
        ? { payload: raw.payload, problem: null, fieldErrors: {} }
        : { payload: undefined, problem: raw.reason, fieldErrors: {} };
    }
    return composed.ok
      ? { payload: composed.payload, problem: null, fieldErrors: {} }
      : { payload: undefined, problem: composed.reason, fieldErrors: composed.fieldErrors };
  }, [composed, raw]);

  const selectKind = useCallback((next: ContentKind) => {
    setKind(next);
    setDraft(draftOf(cardOf(next)));
    setCaseKey('default');
    setRawText(null);
    setRemount(value => value + 1);
  }, []);

  const applyCase = useCallback((key: string) => {
    const target = casesOf(card).find(item => item.key === key);
    if (target === undefined) return;
    setCaseKey(key);
    setRawText(null);
    setDraft(target.build(card));
    setRemount(value => value + 1);
  }, [card]);

  const stepCase = useCallback((delta: number) => {
    const index = caseList.findIndex(item => item.key === caseKey);
    const next = caseList[(index + delta + caseList.length) % caseList.length];
    if (next !== undefined) applyCase(next.key);
  }, [applyCase, caseKey, caseList]);

  const copyPayload = useCallback(() => {
    const text = prettyJson(view.payload);
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 1600);
    }).catch(() => { /* 剪贴板不可用时静默 */ });
  }, [view.payload]);

  const toggleRaw = useCallback(() => {
    if (rawText !== null) {
      const parsed = parseRawJson(rawText);
      if (parsed.ok) {
        setDraft(draftFromPayload(card, parsed.payload));
        setRawText(null);
      }
      return;
    }
    setRawText(prettyJson(view.payload));
  }, [card, rawText, view.payload]);

  return (
    <div className="labFrame">
      <LabCardList cards={LAB_CARDS} current={card.kind} onSelect={selectKind} />

      <section className="labStage">
        <div className="labTop">
          <span className="labTopCrumb">{`模拟聊天栏 · ${card.name}`}</span>
          <span className="labSpacer" />
          <button
            type="button"
            className="labGhost"
            data-on={rawText === null ? undefined : 'true'}
            aria-pressed={rawText !== null}
            onClick={toggleRaw}
            title={rawText === null ? '直接编辑整份 payload' : '切回配置项（用这份 JSON 的解析结果回填）'}
          >
            原始 JSON
          </button>
        </div>
        <div className="labChat">
          <div className="labColumn">
            <div className="labAssistant" role="group" aria-label="预览">
              <LabPreview
              key={`${card.kind}-${remount}`}
              kind={card.kind}
              payload={view.payload}
                problem={view.problem}
              />
            </div>
          </div>
        </div>

      </section>

      <aside className="labConfig">
        <div className="labConfigHead">
          配置项
          <span className="labSpacer" />
          <select
            className="labCaseSelect"
            aria-label="边界状态"
            value={caseKey}
            onChange={event => { applyCase(event.target.value); }}
          >
            {caseList.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
          <button
            type="button"
            className="labIconButton"
            aria-label="上一个状态"
            disabled={caseList.length < 2}
            onClick={() => { stepCase(-1); }}
          >
            ‹
          </button>
          <button
            type="button"
            className="labIconButton"
            aria-label="下一个状态"
            disabled={caseList.length < 2}
            onClick={() => { stepCase(1); }}
          >
            ›
          </button>
        </div>

        {rawText === null ? (
          <LabFieldForm
            card={card}
            draft={draft}
            fieldErrors={view.fieldErrors}
            onValue={(key, value) => { setDraft(current => withValue(current, key, value)); }}
            onOmit={(key, omitted) => { setDraft(current => withOmitted(current, key, omitted)); }}
          />
        ) : (
          <div className="labConfigBody">
            <textarea
              className="labFieldArea"
              aria-label="原始 JSON"
              spellCheck={false}
              value={rawText}
              data-invalid={raw !== null && !raw.ok ? 'true' : undefined}
              onChange={event => { setRawText(event.target.value); }}
            />
            {raw !== null && !raw.ok ? <span className="labFieldError">{raw.reason}</span> : null}
          </div>
        )}

        <div className="labFooter">
          <button
            type="button"
            className="labPrimary"
            disabled={view.payload === undefined}
            onClick={copyPayload}
            title={`当前状态：${currentCase?.label ?? '默认'}`}
          >
            {copied ? '已复制' : '复制载荷 JSON'}
          </button>
        </div>
      </aside>
    </div>
  );
}
