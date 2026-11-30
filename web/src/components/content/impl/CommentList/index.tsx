/**
 * 评论列表
 *
 * 职责：渲染公开评论的作者、评分、时间与正文。
 * 边界：不做评论排序与分页，只按给定顺序渲染。
 */
import { useState, type ReactNode } from 'react';
import { ContentRaw } from '../../ContentRaw';
import { isRecord, readLink, readMaybeText, readNumber, readText, reading } from '../../payload';

/** 一条评论 */
export interface CommentItemProps {
  /** 评论 ID，用作列表 key（例：123456） */
  id: number;
  /** 作者昵称或用户名（例：sai） */
  author: string;
  /** 作者打分（例：8） */
  rating?: number | undefined;
  /** 发表时间（例：2026-04-12） */
  time?: string | undefined;
  /** 评论正文（例：轻音部日常的神） */
  text: string;
  /** 评论页地址（例：https://bgm.tv/subject/1424/comments） */
  url?: string | undefined;
}

/** 入参 */
export interface CommentListProps {
  /** 区块标题（例：大家怎么说） */
  title?: string | undefined;
  /** 评论（例：[{"id":1,"author":"sai","rating":8,"time":"2026-04-12","text":"日常的神"}]） */
  comments: CommentItemProps[];
}

/** 折叠阈值 */
const FOLD_LIMIT = 120;

/** 一条评论 */
function CommentRow({ item }: { item: CommentItemProps }): ReactNode {
  const [expanded, setExpanded] = useState(false);
  const foldable = [...item.text].length > FOLD_LIMIT;
  const shown = expanded || !foldable ? item.text : `${[...item.text].slice(0, FOLD_LIMIT).join('')}…`;
  const facts = [
    item.time,
    item.rating === undefined ? undefined : `${item.rating} 分`,
  ].filter((value): value is string => value !== undefined && value !== '');
  return (
    <li className="contentComment">
      <p className="contentCommentMeta">
        <span className="contentCommentAuthor">{item.author}</span>
        {facts.length === 0 ? null : <span className="contentCommentFacts">{facts.join(' · ')}</span>}
        {item.url === undefined || item.url === '' ? null : (
          <a className="contentCommentLink" href={item.url} target="_blank" rel="noreferrer">评论页</a>
        )}
      </p>
      <p className="contentCommentText">{shown}</p>
      {foldable ? (
        <button type="button" className="contentCommentMore" onClick={() => setExpanded(value => !value)}>
          {expanded ? '收起' : '展开'}
        </button>
      ) : null}
    </li>
  );
}

/** 评论列表 */
export function CommentList({ view }: { view: CommentListProps }): ReactNode {
  if (!isRecord(view)) return <ContentRaw kind="CommentList" data={view} />;
  if (!Array.isArray(view.comments)) return <ContentRaw kind="CommentList" data={view} />;

  const r = reading('CommentList');
  const comments: CommentItemProps[] = [];
  view.comments.forEach((comment, index) => {
    if (!isRecord(comment)) {
      r.miss(`comments[${index}]`, '不是一个对象');
      return;
    }
    const id = readNumber(r, comment.id, `comments[${index}].id`);
    const author = readText(r, comment.author, `comments[${index}].author`);
    const text = readText(r, comment.text, `comments[${index}].text`);
    if (id === undefined || author === '' || text === '') return;
    const rating = readNumber(r, comment.rating, `comments[${index}].rating`);
    const time = readMaybeText(r, comment.time, `comments[${index}].time`);
    const url = readLink(r, comment.url, `comments[${index}].url`);
    comments.push({
      id,
      author,
      text,
      ...(rating === undefined ? {} : { rating }),
      ...(time === undefined ? {} : { time }),
      ...(url === undefined ? {} : { url }),
    });
  });

  const title = readMaybeText(r, view.title, 'title');
  return (
    <section className="contentBlock contentComments" aria-label={title === undefined || title === '' ? '评论列表' : title}>
      {title === undefined || title === '' ? null : <h3 className="contentBlockTitle">{title}</h3>}
      {comments.length === 0 ? (
        <p className="contentEmpty">没有可展示的评论。</p>
      ) : (
        <ul className="contentCommentList">
          {comments.map(comment => <CommentRow key={comment.id} item={comment} />)}
        </ul>
      )}
    </section>
  );
}
