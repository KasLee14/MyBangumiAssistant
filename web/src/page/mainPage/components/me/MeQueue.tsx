/**
 * 下载队列
 *
 * 职责：按状态筛选任务、显示计数并承载添加下载入口。
 * 边界：只读 props；行内动作由任务行自己发起。
 */
import type { ReactNode } from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';
import type { DownloadRecord } from '../../../../types/protocol';
import { isLiveRecord } from '../../../../utils/meLibrary';
import { MeTaskRow } from './MeTaskRow';

/** 队列筛选 */
export type MeQueueFilter = 'all' | 'active' | 'failed' | 'done';

/** 筛选项 */
const FILTERS: readonly { id: MeQueueFilter; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'active', label: '进行中' },
  { id: 'failed', label: '失败' },
  { id: 'done', label: '已完成' }
];

/** 一条任务是否属于某个筛选 */
function matches(record: DownloadRecord, filter: MeQueueFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'active') return isLiveRecord(record);
  if (filter === 'failed') return record.status === 'failed';
  return record.status === 'completed';
}

/** 下载队列 */
export function MeQueue({
  query,
  records,
  filter,
  onFilter,
  configured,
  connected,
  busyKeys,
  onAdd,
  onOpenSettings,
  onReconnect
}: {
  query: string;
  records: readonly DownloadRecord[];
  filter: MeQueueFilter;
  onFilter(filter: MeQueueFilter): void;
  configured: boolean;
  connected: boolean;
  busyKeys: ReadonlySet<string>;
  onAdd(): void;
  onOpenSettings(): void;
  onReconnect(): void;
}): ReactNode {
  const matching = records.filter(record => record.title.toLowerCase().includes(query));
  const rows = matching.filter(record => matches(record, filter));
  return (
    <div className="meQueuePanel">
      <div className="meQueueHead">
        <div className="meFilters" role="tablist" aria-label="下载状态筛选">
          {FILTERS.map(item => (
            <button
              type="button"
              role="tab"
              key={item.id}
              aria-selected={item.id === filter}
              data-on={item.id === filter}
              onClick={() => {
                onFilter(item.id);
              }}
            >
              {item.label}
              <small>{matching.filter(record => matches(record, item.id)).length}</small>
            </button>
          ))}
        </div>
        <button type="button" className="mePrimary" onClick={onAdd}>
          <MeIcon name="plus" size={15} />
          添加下载
        </button>
      </div>
      {configured ? null : (
        <p className="meInlineError" data-tone="warn">
          <MeIcon name="alert" size={14} />
          还没有配置 qBittorrent，下载任务暂时只会记录在本机。
          <button type="button" className="meLinkBtn" onClick={onOpenSettings}>
            去配置
          </button>
        </p>
      )}
      {configured && !connected ? (
        <p className="meInlineError">
          <MeIcon name="alert" size={14} />
          暂时无法访问 qBittorrent，进度可能不是最新的。
          <button type="button" className="meLinkBtn" onClick={onReconnect}>
            重试
          </button>
          <button type="button" className="meLinkBtn" onClick={onOpenSettings}>
            检查设置
          </button>
        </p>
      ) : null}
      {rows.length === 0 ? (
        <div className="meEmpty">
          <p>
            {query !== ''
              ? '没有找到匹配的下载任务。'
              : records.length === 0
                ? '还没有下载任务。'
                : '此分类暂无任务。'}
          </p>
          <button type="button" className="mePlain" onClick={onAdd}>
            从收藏里挑一部
          </button>
        </div>
      ) : (
        <div className="meQueue">
          {rows.map(record => (
            <MeTaskRow
              key={record.releaseId}
              record={record}
              busy={busyKeys.has(`task:${record.releaseId}`)}
              removing={busyKeys.has(`remove:${record.releaseId}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
