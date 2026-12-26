/**
 * 视图封面
 *
 * 职责：按形状渲染封面图，加载中转圈、无图与失败出文案。
 * 边界：只校验图片地址与加载结果，不判断站点数据是否可访问。
 */
import { Image } from '@noir/ui';
import { type ReactNode } from 'react';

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

/** 校验图片地址，不可用时返回 null */
function posterSrc(src: string | null | undefined): string | null {
  if (src === null || src === undefined || src === '') return null;
  return readImage(SILENT, src, 'src') ?? null;
}

/** 封面：加载中转圈，无图与失败出文案 */
export function Poster({ src, name, shape = 'cover', fit, align, eager }: PosterProps): ReactNode {
  const className =
    shape === 'figure' ? 'vFigure' : ['vPoster', SHAPE_CLASS[shape]].filter(Boolean).join(' ');
  return (
    <Image
      className={className}
      src={posterSrc(src)}
      alt={name}
      decorative
      loading={eager ? 'eager' : 'lazy'}
      {...(fit ? { fit } : {})}
      {...(align ? { align } : {})}
    />
  );
}
