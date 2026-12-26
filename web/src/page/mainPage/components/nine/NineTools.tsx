/**
 * 个人工具页
 *
 * 职责：展示九宫格工具海报和独立编辑页。
 * 边界：使用独立草稿，不接管会话输入。
 */
import { useState, type ReactNode } from 'react';

import { presets, type ToolKey } from './forms';
import { NineCard } from './NineCard';
import { ToolArt } from './ToolArt';

import '../../styles/me.css';
import '../../styles/studio.css';
import '../../styles/gallery.css';

/** 切换工具海报墙与编辑页 */
export function NineTools(): ReactNode {
  const [editing, edit] = useState<ToolKey | null>(null);
  const selected = presets.find(t => t.key === editing);
  return (
    <section className={selected ? 'meView workStudio' : 'meView'}>
      <div className="mePage">
        <div className="meWrap nineTools">
          {selected ? (
            <>
              <button type="button" className="mePlain" onClick={() => edit(null)}>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M20 12H4m7-7-7 7 7 7" />
                </svg>
                工具
              </button>
              <NineCard tool={selected.key} />
            </>
          ) : (
            <>
              <h1 className="meTitle">工具</h1>
              <div className="meGrid handGallery">
                {presets.map(t => (
                  <button
                    type="button"
                    className="meTile nineEntry"
                    aria-label={t.name}
                    key={t.key}
                    onClick={() => edit(t.key)}
                  >
                    <ToolArt preset={t} />
                    <span className="meName">
                      {t.name}
                      <svg
                        aria-hidden="true"
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M5 12h14m-6-6 6 6-6 6" />
                      </svg>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
