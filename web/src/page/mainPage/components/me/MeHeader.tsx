/**
 * 我的 Bangumi 标题区
 *
 * 职责：标题、最近同步、刷新、下载器状态与账号入口。
 * 边界：只读 props，不取 store。
 */
import { Button, IconButton } from '@noir/ui';
import { useState, type ReactNode } from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';

/** 下载器状态语气 */
export type MeChipState = 'connected' | 'failed' | 'idle' | 'off';

/** 下载器状态说明 */
const CHIP_TITLE: Record<MeChipState, string> = {
  connected: '本机 qBittorrent 已连接 · 打开下载设置',
  failed: '本机 qBittorrent 连接失败 · 打开下载设置',
  idle: '本机 qBittorrent 未检测 · 打开下载设置',
  off: '还没有配置 qBittorrent · 打开下载设置'
};

/** 标题区 */
export function MeHeader({
  stamp,
  syncing,
  onSync,
  chip,
  chipText,
  onOpenSettings,
  avatar,
  accountName,
  onOpenAccount
}: {
  stamp: string;
  syncing: boolean;
  onSync(): void;
  chip: MeChipState;
  chipText: string;
  onOpenSettings(): void;
  avatar: string | null;
  accountName: string;
  onOpenAccount(): void;
}): ReactNode {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const initial = accountName === '' ? '·' : accountName.slice(0, 1).toUpperCase();
  const broken = avatar === null || avatarFailed;
  return (
    <header className="meHead">
      <h1 className="meTitle">我的 Bangumi</h1>
      <div className="meTools">
        <span className="meStamp">{stamp}</span>
        <IconButton
          variant="ghost"
          className="meActionIcon"
          data-spin={syncing}
          disabled={syncing}
          title="同步收藏与订阅"
          aria-label="同步收藏与订阅"
          onClick={onSync}
        >
          <MeIcon name="sync" size={17} />
        </IconButton>
        <span className="meDivider" aria-hidden="true" />
        <Button
          className="meChip"
          data-state={chip}
          aria-label={chipText}
          title={CHIP_TITLE[chip]}
          onClick={onOpenSettings}
        >
          <i className="meChipDot" aria-hidden="true" />
          <span className="meChipText">{chipText}</span>
          <MeIcon name="tune" size={15} />
        </Button>
        <button
          type="button"
          className="meAvatar"
          aria-label={`${accountName === '' ? '账号' : accountName} · 账号设置`}
          title={`${accountName === '' ? '账号' : accountName} · 账号设置`}
          onClick={onOpenAccount}
        >
          {broken ? (
            initial
          ) : (
            <img
              src={avatar}
              alt=""
              loading="lazy"
              onError={() => {
                setAvatarFailed(true);
              }}
            />
          )}
        </button>
      </div>
    </header>
  );
}
