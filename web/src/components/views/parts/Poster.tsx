/**
 * 视图封面
 *
 * 职责：按形状渲染封面图，无图或加载失败时显示首字。
 * 边界：只校验图片地址是否可用，不判断站点数据是否可访问。
 */
import { useState, type ReactNode } from 'react';
import { readImage, type Reading } from '../../content/payload';

/** 封面形状 */
export type PosterShape = 'cover' | 'thumb' | 'rectSm' | 'rectMd' | 'charRect' | 'figure';

/** 封面入参 */
export interface PosterProps {
  /** 图片地址 */
  src?: string | null | undefined;
  /** 名称，用于首字与替代文本 */
  name: string;
  /** 形状 */
  shape?: PosterShape | undefined;
  /** 立绘不裁切 */
  fit?: 'contain' | undefined;
}

/** 形状对应的类名 */
const SHAPE_CLASS: Record<PosterShape, string> = {
  cover: '',
  thumb: 'vThumb',
  rectSm: 'vRectSm',
  rectMd: 'vRectMd',
  charRect: 'vCharRect',
  figure: 'vFigure',
};

/** 校验图片地址时不告警的上下文 */
const SILENT: Reading = { kind: 'Poster', miss: () => undefined };

/** 取名称首字，空名给问号 */
function firstChar(name: string): string {
  return Array.from(name.trim())[0] ?? '?';
}

/** 校验图片地址，不可用时返回 null */
function posterSrc(src: string | null | undefined): string | null {
  if (src === null || src === undefined || src === '') return null;
  return readImage(SILENT, src, 'src') ?? null;
}

/** 封面：无图或加载失败时显示首字 */
export function Poster({ src, name, shape = 'cover', fit }: PosterProps): ReactNode {
  const [failed, setFailed] = useState<string | null>(null);
  const url = posterSrc(src);
  const figure = shape === 'figure';
  const className = figure ? 'vFigure' : ['vPoster', SHAPE_CLASS[shape]].filter(item => item !== '').join(' ');
  const broken = url === null || failed === url;
  return (
    <span className={className} data-empty={broken ? '1' : '0'} data-fit={fit}>
      <span className={figure ? 'vFigureInitial' : 'vPosterInitial'} aria-hidden="true">{firstChar(name)}</span>
      {url === null || broken ? null : (
        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed(url)} />
      )}
    </span>
  );
}
