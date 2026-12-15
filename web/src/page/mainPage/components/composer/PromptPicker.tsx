/**
 * 推荐问题
 *
 * 职责：按批次展示推荐问题，选中后直接发送到当前会话。
 * 边界：发送与会话状态由外壳管理。
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/** 推荐问题批次 */
export const PROMPT_BATCHES = [
  ['这季有什么新番值得追？', '花泽香菜的生日是哪天？', '我平时打分偏高还是偏低？'],
  ['有哪几部小众动画值得补？', '今天有哪些动画更新？', '京阿尼有哪些值得一看的作品？'],
  ['按我的喜好，推荐几部动画吧', '平泽唯的生日是哪天？', 'Bangumi 最近的评分是不是有点膨胀？'],
  [
    '有没有看完让人意难平的动画？',
    '帮我下载《FX战士久留美》最新一集',
    '我最喜欢哪家动画制作公司？'
  ],
  [
    '推荐几部适合吃饭时看的轻松番',
    'JOJO 有几季？按什么顺序看？',
    '新海诚的作品在 Bangumi 上评分如何？'
  ],
  [
    '有没有像《葬送的芙莉莲》一样的动画？',
    '最近有哪些动画在播？',
    '我打分和大众差距最大的动画是哪部？'
  ],
  [
    '最近十年评分最高的动画有哪些？',
    '下个季度有哪些值得期待的新番？',
    '远坂凛和牧濑红莉栖是同一个声优吗？'
  ],
  [
    '有哪些被名字耽误的好动画？',
    'Fate 系列应该从哪一部开始看？',
    '根据我的收藏，分析一下我的二次元口味'
  ],
  [
    '帮我下载《孤独摇滚！》全集',
    '哪位声优配过的高分动画最多？',
    '我想看的动画里，有哪些值得优先补？'
  ],
  [
    '有哪些动画已经官宣第二季了？',
    '《进击的巨人》为什么换了制作公司？',
    'Bangumi 上有哪些评分两极分化严重的动画？'
  ]
] as const;

/** 推荐问题入口参数 */
interface PromptPickerProps {
  /** 暂停发送 */
  disabled: boolean;
  /** 发送所选问题 */
  onSend(text: string): void | Promise<void>;
}

/** 星光图标 */
function SparkIcon(): ReactNode {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 3Q11 11 19 12Q11 13 10 21Q9 13 1 12Q9 11 10 3ZM19 2v5m-2.5-2.5h5" />
    </svg>
  );
}

/** 换一批图标 */
function RefreshIcon(): ReactNode {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 11a8 8 0 0 0-14-5L3 9m0-5v5h5M4 13a8 8 0 0 0 14 5l3-3m0 5v-5h-5" />
    </svg>
  );
}

/** 按批次展示问题并发送所选问题 */
export function PromptPicker({ disabled, onSend }: PromptPickerProps): ReactNode {
  const [batch, setBatch] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [sending, setSending] = useState(false);
  const locked = useRef(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (collapsed) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      setCollapsed(true);
      toggle.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [collapsed]);

  const nextBatch = (): void => {
    setBatch(current => (current + 1) % PROMPT_BATCHES.length);
  };

  const questions = PROMPT_BATCHES[batch] ?? PROMPT_BATCHES[0];

  const select = (question: string): void => {
    if (locked.current) return;
    locked.current = true;
    setSending(true);
    setCollapsed(true);
    void Promise.resolve(onSend(question)).finally(() => {
      locked.current = false;
      setSending(false);
    });
  };

  return (
    <section className="ideas quick">
      <div className="line">
        <button
          ref={toggle}
          type="button"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(value => !value)}
        >
          <SparkIcon />
          试试这样问
          <span>{collapsed ? '＋' : '−'}</span>
        </button>
        {collapsed ? null : (
          <button type="button" onClick={nextBatch}>
            <RefreshIcon />
            换一批
          </button>
        )}
      </div>
      <div className="batchSlot">
        {PROMPT_BATCHES.map((questions, index) => (
          <div key={index} aria-hidden="true" className="batchMeasure">
            {questions.map(question => (
              <span key={question} className="askMeasure">
                {question}
              </span>
            ))}
          </div>
        ))}
        {collapsed ? null : (
          <div key={batch} className="bubbles">
            {questions.map((question, index) => (
              <button
                key={question}
                type="button"
                className="ask"
                disabled={disabled || sending}
                style={{ '--i': index } as CSSProperties}
                onClick={() => select(question)}
              >
                {question}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
