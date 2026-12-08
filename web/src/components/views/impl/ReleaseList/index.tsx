/**
 * 蜜柑资源列表
 *
 * 职责：渲染种子搜索的结果行与外链。
 * 边界：只消费结果载荷，不判空、不拼分页。
 */
import type { ReactNode } from 'react';

import type { MikanReleaseItem, ToolResultOf } from '@bgm/contract';

import { dateText, releaseLanguageText, releaseResolutionText, relTimeText } from '../../format';
import { SiteLink } from '../../parts/SiteLink';

/** 一条资源行 */
function ReleaseRow({ item }: { item: MikanReleaseItem }): ReactNode {
  const language = releaseLanguageText(item.title);
  const resolution = releaseResolutionText(item.title);
  const time = relTimeText(item.pubDate) ?? dateText(item.pubDate);
  return (
    <li className="vRelRow">
      <div className="vRelMain">
        <span className="vRelMeta">
          {item.subgroup === '' ? null : <span className="vRelTag">{item.subgroup}</span>}
          {language === null ? null : <span className="vRelTag">{language}</span>}
          {resolution === null ? null : <span className="vRelTag">{resolution}</span>}
          <span className="vRelRight">
            <span className="vRelSize">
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
              {item.size}
            </span>
            {time === null ? null : (
              <span className="vRelTime">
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
                {time}
              </span>
            )}
          </span>
        </span>
        <p className="vRelTitle" title={item.title}>
          <a className="vRelTitleLink" href={item.episodeUrl} target="_blank" rel="noreferrer">
            {item.title}
          </a>
        </p>
      </div>
      <a className="vRelDl" href={item.torrentUrl} target="_blank" rel="noreferrer">
        下载
      </a>
    </li>
  );
}

/** 资源列表视图 */
export function ReleaseList({ data }: { data: ToolResultOf<'releases'> }): ReactNode {
  if (data.releases.length === 0) return null;
  return (
    <>
      <ul className="vRelList">
        {data.releases.map((item, index) => (
          <ReleaseRow key={`${item.id}-${index}`} item={item} />
        ))}
      </ul>
      <SiteLink data={data} label="在蜜柑计划搜索 ↗" />
    </>
  );
}
