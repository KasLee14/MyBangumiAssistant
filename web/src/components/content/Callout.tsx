/**
 * 四态提示卡
 *
 * 职责：渲染进行中、成功、警告、失败四种状态卡。
 * 边界：不做状态判定，状态由宿主下发。
 */
import type { ReactNode } from 'react';
import { StarBorder } from '../motion/vendor/StarBorder';
import { ContentRaw } from './ContentRaw';
import { isRecord, readChoice, readMaybeText, readText, reading } from './payload';

/** 入参 */
export interface CalloutProps {
  /** 语义色调（例：success） */
  tone: 'progress' | 'success' | 'warning' | 'error';
  /** 主文案（例：已写入 3 项修改） */
  text: string;
  /** 补充说明（例：这一步由宿主执行，界面只反映状态） */
  detail?: string;
}

/** 色调候选 */
const TONES = ['progress', 'success', 'warning', 'error'] as const;

/** 四态文案与图标 */
const TONE: Record<CalloutProps['tone'], { mark: string; label: string }> = {
  progress: { mark: '·', label: '进行中' },
  success: { mark: '✓', label: '成功' },
  warning: { mark: '△', label: '注意' },
  error: { mark: '×', label: '失败' },
};

/** 四态提示卡 */
export function Callout({ view }: { view: CalloutProps }): ReactNode {
  if (!isRecord(view)) return <ContentRaw kind="Callout" data={view} />;

  const r = reading('Callout');
  const tone = readChoice(r, view.tone, 'tone', TONES, 'warning');
  const text = readText(r, view.text, 'text');
  const detail = readMaybeText(r, view.detail, 'detail');
  const meta = TONE[tone];

  return (
    <div className="contentBlock contentCallout" data-tone={tone} role="status">
      {tone === 'progress' ? (
        <StarBorder
          as="div"
          className="contentCalloutGlow"
          animated
          thickness={0}
          color="color-mix(in srgb, var(--bgm-interactive) 12%, transparent)"
          speed="2.2s"
          borderColor="transparent"
          backgroundColor="transparent"
          textColor="inherit"
          aria-hidden="true"
        />
      ) : null}
      <span className="contentCalloutMark" aria-hidden="true">{meta.mark}</span>
      <span className="contentCalloutText">{text}</span>
      <span className="contentCalloutTone">{meta.label}</span>
      {detail === undefined || detail === '' ? null : <p className="contentCalloutDetail">{detail}</p>}
    </div>
  );
}
