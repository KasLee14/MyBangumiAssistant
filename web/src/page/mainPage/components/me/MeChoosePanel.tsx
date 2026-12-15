/**
 * 选择番剧
 *
 * 职责：列出收藏与订阅，供添加下载时进入资源选择。
 * 边界：只读 props，选中后由容器推入详情。
 */
import type { ReactNode } from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';
import { titleOf, type MeTile } from '../../../../utils/meLibrary';

/** 选择番剧 */
export function MeChoosePanel({
  tiles,
  onPick
}: {
  tiles: readonly MeTile[];
  onPick(bgmId: number): void;
}): ReactNode {
  if (tiles.length === 0) {
    return <p className="meEmptyNote">还没有收藏或订阅，先在 Bangumi 上收藏几部动画吧。</p>;
  }
  return (
    <div className="meChoose">
      {tiles.map(tile => {
        const title = titleOf(tile);
        const latest = tile.latestEpisode;
        return (
          <button
            type="button"
            className="meChooseRow"
            key={tile.bgmId}
            title={title}
            onClick={() => {
              onPick(tile.bgmId);
            }}
          >
            <span className="meChooseCover">
              {tile.image === null ? (
                <span className="meTaskFallback" aria-hidden="true">
                  {title.slice(0, 1)}
                </span>
              ) : (
                <img src={tile.image} alt="" loading="lazy" />
              )}
            </span>
            <span className="meChooseText">
              <b>{title}</b>
              <small>
                {tile.subscription === null ? '未订阅' : '已订阅'}
                {latest === null ? '' : ` · 更新至 ${latest} 集`}
              </small>
            </span>
            <MeIcon name="right" size={15} />
          </button>
        );
      })}
    </div>
  );
}
