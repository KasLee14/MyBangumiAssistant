/**
 * 视图封面
 *
 * 职责：按形状渲染封面图，加载中转圈、无图与失败出文案。
 * 边界：只校验图片地址与加载结果，不判断站点数据是否可访问。
 */
import { useState, type ReactNode } from 'react';

import { readImage, type Reading } from '../content';

/** 封面形状 */
export type PosterShape =
  'cover' | 'thumb' | 'rectSm' | 'rectMd' | 'charRect' | 'figure' | 'portrait' | 'frame';

/** 封面入参 */
export interface PosterProps {
  /** 图片地址 */
  src?: string | null | undefined;
  /** 名称，用于兜底状态的可访问名 */
  name: string;
  /** 优先请求首行封面 */
  eager?: boolean;
  /** 形状 */
  shape?: PosterShape | undefined;
  /** 立绘不裁切 */
  fit?: 'contain' | undefined;
  /** 裁切对齐，缺省居中 */
  align?: 'top' | undefined;
}

/** 形状对应的类名 */
const SHAPE_CLASS: Record<PosterShape, string> = {
  cover: '',
  thumb: 'vThumb',
  rectSm: 'vRectSm',
  rectMd: 'vRectMd',
  charRect: 'vCharRect',
  figure: 'vFigure',
  portrait: 'vPortrait',
  frame: 'vFrame'
};

/** 校验图片地址时不告警的上下文 */
const SILENT: Reading = { kind: 'Poster', miss: () => undefined };

/** 图片加载结果 */
type LoadOutcome = { url: string; status: 'ready' | 'failed' } | null;

/** 由地址与加载结果推出封面状态 */
function posterState(
  url: string | null,
  outcome: LoadOutcome
): 'empty' | 'loading' | 'ready' | 'failed' {
  if (url === null) return 'empty';
  if (outcome !== null && outcome.url === url) return outcome.status;
  return 'loading';
}

/** 校验图片地址，不可用时返回 null */
function posterSrc(src: string | null | undefined): string | null {
  if (src === null || src === undefined || src === '') return null;
  return readImage(SILENT, src, 'src') ?? null;
}

/** 封面：加载中转圈，无图与失败出文案 */
export function Poster({ src, name, shape = 'cover', fit, align, eager }: PosterProps): ReactNode {
  const [outcome, setOutcome] = useState<LoadOutcome>(null);
  const url = posterSrc(src);
  const status = posterState(url, outcome);
  const figure = shape === 'figure';
  const className = figure
    ? 'vFigure'
    : ['vPoster', SHAPE_CLASS[shape]].filter(item => item !== '').join(' ');
  const note = status === 'empty' ? '无图片' : status === 'failed' ? '加载失败' : null;
  const label =
    status === 'ready' ? undefined : `${name === '' ? '图片' : name}，${note ?? '加载中'}`;
  const settle = (next: 'ready' | 'failed', at: string | null): void => {
    if (at === null) return;
    setOutcome(current =>
      current !== null && current.url === at && current.status === next
        ? current
        : { url: at, status: next }
    );
  };
  const checkComplete = (node: HTMLImageElement | null): void => {
    if (!node?.complete) return;
    settle(node.naturalWidth > 0 ? 'ready' : 'failed', url);
  };
  return (
    <span
      className={className}
      data-empty={status === 'ready' ? '0' : '1'}
      data-state={status}
      data-fit={fit}
      data-align={align}
      role={status === 'ready' ? undefined : 'img'}
      aria-label={label}
      aria-busy={status === 'loading' ? true : undefined}
    >
      {status === 'loading' ? <span className="vPosterSpin" aria-hidden="true" /> : null}
      {note === null ? null : (
        <span className="vPosterNote" aria-hidden="true">
          {note}
        </span>
      )}
      {url === null || status === 'failed' ? null : (
        <img
          ref={checkComplete}
          src={url}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => {
            settle('ready', url);
          }}
          onError={() => {
            settle('failed', url);
          }}
        />
      )}
    </span>
  );
}
