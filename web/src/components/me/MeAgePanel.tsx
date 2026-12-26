/**
 * AGE 在线播放区域
 *
 * 职责：展示匹配中、候选、空结果、失败与已解析状态及纠错入口。
 * 边界：只接收状态与回调，不查询宿主也不自行外跳。
 */
import { Button, SearchInput } from '@noir/ui';
import { useEffect, useState, type ReactNode } from 'react';

import type { AgeCandidate } from '../../types/protocol';
import type { AgeState } from '../../utils/age/ageResolve';
import { ageSearchLink } from '../../utils/age/ageTarget';
import { MeIcon } from '../icons/MeIcons';

/** 同类标题的出现次数 */
function titleCount(items: readonly AgeCandidate[], title: string): number {
  return items.filter(item => item.title === title).length;
}

/** 候选的辅助信息 */
function candidateMeta(item: AgeCandidate, duplicate: boolean): string {
  const parts: string[] = [];
  if (item.year !== undefined) parts.push(`${item.year} 年`);
  if (item.type !== undefined) parts.push(item.type);
  if (duplicate || parts.length === 0) parts.push(`ID ${item.ageId}`);
  return parts.join(' · ');
}

/** 错误原因的回退文案 */
function errorFallback(reason: AgeState['errorReason']): string {
  if (reason === 'timeout') return '请求超时，请稍后重试。';
  if (reason === 'blocked') return 'AGE 暂时无法访问或需要验证。';
  if (reason === 'parse') return '页面无法解析，暂时无法匹配。';
  return '无法连接 AGE，请检查网络或代理。';
}

/** AGE 区域 */
export function MeAgePanel({
  state,
  onSearch,
  onSelect,
  onRetry,
  onRematch,
  onCancel
}: {
  state: AgeState;
  onSearch(keyword: string): void;
  onSelect(ageId: string): void;
  onRetry(): void;
  onRematch(): void;
  onCancel(): void;
}): ReactNode {
  const [input, setInput] = useState(state.keyword);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setInput(state.keyword);
  }, [state.keyword]);

  useEffect(() => {
    if (state.phase !== 'candidates' && state.phase !== 'not_found' && state.phase !== 'error') {
      setCollapsed(false);
    }
  }, [state.phase]);

  if (state.phase === 'idle') return null;

  if (state.phase === 'loading') {
    return (
      <div className="meAge" data-tone="loading" aria-live="polite">
        <div className="meAgeStatus">
          <MeIcon name="loader" size={14} />
          <span>匹配中…</span>
          <Button variant="ghost" type="button" className="meLinkBtn" onClick={onCancel}>
            取消
          </Button>
        </div>
      </div>
    );
  }

  if (state.phase === 'resolved') {
    const play = state.target === 'play';
    const status = state.opened
      ? play
        ? '已打开 AGE 播放页。'
        : 'AGE 无法确认第一集，已打开详情页，请在 AGE 选集。'
      : play
        ? '未能自动打开，请手动打开播放页。'
        : '未能自动打开，请手动打开详情页。';
    return (
      <div className="meAge" data-tone="resolved">
        <div className="meAgeStatus">
          <MeIcon name={play ? 'check' : 'alert'} size={14} />
          <span>{status}</span>
          {!state.opened && state.url !== null ? (
            <a className="meLinkBtn" href={state.url} target="_blank" rel="noreferrer">
              {play ? '打开播放页' : '打开详情页'}
            </a>
          ) : null}
          <Button variant="ghost" type="button" className="meLinkBtn" onClick={onRematch}>
            重新匹配
          </Button>
        </div>
      </div>
    );
  }

  const keyword = input.trim();
  const heading = state.phase === 'candidates' ? 'AGE · 选择番剧' : 'AGE · 在线播放';
  return (
    <section className="meAge" data-tone={state.phase} aria-label={heading}>
      <div className="meAgeHead">
        <span className="meAgeTitle">{heading}</span>
        <button
          type="button"
          className="meAgeToggle"
          aria-expanded={!collapsed}
          onClick={() => {
            setCollapsed(current => !current);
          }}
        >
          {collapsed ? '展开' : '收起'}
        </button>
      </div>
      {collapsed ? null : (
        <>
          {state.phase === 'candidates' ? (
            <p className="meAgeNote">无法唯一确认，请选择对应版本。</p>
          ) : state.phase === 'not_found' ? (
            <p className="meAgeNote">未找到对应番剧，试试其他名称。</p>
          ) : (
            <p className="meAgeError" role="alert">
              <MeIcon name="alert" size={14} />
              {state.errorMessage ?? errorFallback(state.errorReason)}
            </p>
          )}
          <form
            className="meAgeForm"
            onSubmit={event => {
              event.preventDefault();
              if (keyword !== '') onSearch(keyword);
            }}
          >
            <SearchInput
              className="meAgeInput"
              value={input}
              placeholder="搜索 AGE 番剧"
              aria-label="AGE 搜索关键词"
              onValueChange={setInput}
            />
            <Button type="submit" className="mePlain" disabled={keyword === ''}>
              <MeIcon name="search" size={14} />
              搜索
            </Button>
          </form>
          {state.phase === 'candidates' ? (
            <div className="meAgeList">
              {state.items.map(item => (
                <button
                  type="button"
                  className="meAgeItem"
                  key={item.ageId}
                  onClick={() => {
                    onSelect(item.ageId);
                  }}
                >
                  <span className="meAgeItemTitle">{item.title}</span>
                  <span className="meAgeItemMeta">
                    {candidateMeta(item, titleCount(state.items, item.title) > 1)}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          <div className="meAgeActions">
            {state.phase === 'error' ? (
              <Button type="button" className="mePlain" onClick={onRetry}>
                <MeIcon name="retry" size={14} />
                重试
              </Button>
            ) : null}
            {keyword === '' ? null : (
              <a
                className="meLinkBtn"
                href={ageSearchLink(keyword)}
                target="_blank"
                rel="noreferrer"
              >
                在 AGE 搜索
              </a>
            )}
          </div>
        </>
      )}
    </section>
  );
}
