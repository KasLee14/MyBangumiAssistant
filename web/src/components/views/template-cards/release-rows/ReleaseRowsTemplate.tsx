/**
 * 资源行模板
 *
 * 职责：一行一条种子，渲染标签、体积、时间与下载。
 * 边界：只消费资源条目，不判空、不切片。
 */
import type { ReactNode } from 'react';

import { SiteFooter } from '../../parts/SiteLink';
import type { ReleaseRowItem, ReleaseRowsTemplateProps } from './types';

/** 体积图标 */
function SizeIcon(): ReactNode {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="22" y1="12" x2="2" y2="12" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
      <line x1="6" y1="16" x2="6.01" y2="16" />
      <line x1="10" y1="16" x2="10.01" y2="16" />
    </svg>
  );
}

/** 时间图标 */
function TimeIcon(): ReactNode {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

/** 一条资源行 */
function ReleaseRow({ item }: { item: ReleaseRowItem }): ReactNode {
  return (
    <li className="vResRow">
      <div className="vResMain">
        <span className="vResMeta">
          {item.subgroup === '' ? null : <span className="vResTag">{item.subgroup}</span>}
          {item.language === null ? null : <span className="vResTag">{item.language}</span>}
          {item.resolution === null ? null : <span className="vResTag">{item.resolution}</span>}
          <span className="vResRight">
            <span className="vResSize">
              <SizeIcon />
              {item.size}
            </span>
            {item.time === null ? null : (
              <span className="vResTime">
                <TimeIcon />
                {item.time}
              </span>
            )}
          </span>
        </span>
        <p className="vResTitle" title={item.title}>
          <a className="vResTitleLink" href={item.episodeUrl} target="_blank" rel="noreferrer">
            {item.title}
          </a>
        </p>
      </div>
      <a className="vResDl" href={item.torrentUrl} target="_blank" rel="noreferrer">
        下载
      </a>
    </li>
  );
}

/** 资源行模板 */
export function ReleaseRowsTemplate({ items, footer }: ReleaseRowsTemplateProps): ReactNode {
  if (items.length === 0) return null;
  return (
    <>
      <ul className="vResList">
        {items.map((item, index) => (
          <ReleaseRow key={`${item.id}-${index}`} item={item} />
        ))}
      </ul>
      <SiteFooter footer={footer} />
    </>
  );
}
