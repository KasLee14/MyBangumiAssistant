/**
 * 作品搜索弹窗
 *
 * 职责：输入后检索公开动画、分页与选片。
 * 边界：每次查询独立取消，不保留上一页结果。
 */
import { Button, SearchInput } from '@noir/ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import type { NinePage, NineWork, WorkMedium } from '../../../../types/protocol';
import { searchWorks } from '../../../../utils/api';
import type { Slots } from './board';

/** 选择一部作品 */
export function NinePicker({
  medium,
  topic,
  slot,
  slots,
  choose,
  close
}: {
  medium: WorkMedium;
  topic: string;
  slot: number;
  slots: Slots;
  choose: (work: NineWork | null) => void;
  close: () => void;
}): ReactNode {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, type] = useState('');
  const [composing, compose] = useState(false);
  const [page, changePage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<NinePage | null>(null);
  const [error, setError] = useState('');
  const keyword = text.trim();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector('input')?.focus();
    return () => dialog?.close();
  }, []);
  useEffect(() => {
    if (!keyword || composing) return;
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => {
        void searchWorks({ keyword, page, medium }, controller.signal)
          .then(data => {
            if (!controller.signal.aborted) setResult(data);
          })
          .catch((e: unknown) => {
            if (!controller.signal.aborted)
              setError(e instanceof Error ? e.message : '搜索失败，请重试。');
          });
      },
      page === 1 && retry === 0 ? 320 : 0
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [keyword, page, composing, retry, medium]);
  function reset(next: number): void {
    setResult(null);
    setError('');
    changePage(next);
  }
  const pages =
    result?.total === null || !result ? null : Math.ceil(result.total / result.pageSize);
  return (
    <dialog
      ref={ref}
      className="pickModal"
      aria-label="搜索作品"
      onCancel={close}
      onPointerDown={e => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="pickBody">
        <header>
          <b>{topic || '选择第 ' + (slot + 1) + ' 格'}</b>
          <button type="button" aria-label="关闭" onClick={close}>
            ×
          </button>
        </header>
        <SearchInput
          aria-label="搜索作品"
          maxLength={100}
          value={text}
          placeholder={medium === 'manga' ? '输入漫画名称搜索 Bangumi' : '输入动画名称搜索 Bangumi'}
          onCompositionStart={() => compose(true)}
          onCompositionEnd={() => compose(false)}
          onValueChange={value => {
            if (value.trim() !== keyword) {
              reset(1);
              setRetry(0);
            }
            type(value);
          }}
        />
        {!keyword || composing ? (
          <p>输入中文名或原名查找{medium === 'manga' ? '漫画' : '动画'}。</p>
        ) : error ? (
          <p role="alert">
            {error}{' '}
            <button
              type="button"
              onClick={() => {
                reset(page);
                setRetry(n => n + 1);
              }}
            >
              重试
            </button>
          </p>
        ) : !result ? (
          <p role="status">正在搜索「{keyword}」…</p>
        ) : (
          <>
            {result.items.length === 0 ? (
              <p>没有找到匹配的作品。</p>
            ) : (
              <div className="filmList" key={page}>
                {result.items.map(work => {
                  const old = slots.findIndex(item => item?.id === work.id);
                  return (
                    <button
                      type="button"
                      className="filmOption"
                      key={work.id}
                      aria-pressed={old >= 0}
                      disabled={!work.image}
                      title={work.original}
                      onClick={() => choose(work)}
                    >
                      {work.image ? (
                        <img src={work.image} alt="" referrerPolicy="no-referrer" />
                      ) : (
                        <span className="noNineImage">暂无封面</span>
                      )}
                      <span>{work.name}</span>
                      <small>{work.date.slice(0, 4)}</small>
                      {old >= 0 && <b>{old === slot ? '当前' : '与第 ' + (old + 1) + ' 格互换'}</b>}
                    </button>
                  );
                })}
              </div>
            )}
            {(page > 1 || result.hasMore) && (
              <nav aria-label="搜索结果分页">
                <Button type="button" disabled={page === 1} onClick={() => reset(page - 1)}>
                  上一页
                </Button>
                <span>
                  第 {page} 页{pages ? ' / 共 ' + pages + ' 页' : ''}
                </span>
                <Button type="button" disabled={!result.hasMore} onClick={() => reset(page + 1)}>
                  下一页
                </Button>
              </nav>
            )}
          </>
        )}
        {slots[slot] && (
          <button type="button" className="unset" onClick={() => choose(null)}>
            移除这部作品
          </button>
        )}
      </div>
    </dialog>
  );
}
