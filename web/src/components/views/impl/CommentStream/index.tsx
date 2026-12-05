/**
 * 作品评论视图
 *
 * 职责：渲染评论卡，长文折叠并标注数据源。
 * 边界：只读评论载荷，空结果交给容器。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SubjectComment, ToolResultOf } from '@bgm/contract';
import { COMMENT_SHOW_LIMIT } from '@bgm/contract';
import { relTimeText, statusShort } from '../../format';
import { ScoreChip } from '../../parts/Badges';
import { SiteLink } from '../../parts/SiteLink';

/** 评论视图的数据源兜底 */
const DEFAULT_SOURCE = 'next.bgm.tv/p1';

/** 取名字首字 */
function firstChar(name: string): string {
  return Array.from(name)[0] ?? '?';
}

/** 显示名：昵称优先，空则用户名 */
function displayName(item: SubjectComment): string {
  const nickname = item.author.nickname;
  if (nickname !== null && nickname !== '') return nickname;
  const username = item.author.username;
  return username !== null && username !== '' ? username : '匿名';
}

/** 一条评论卡 */
function CommentCard({ item }: { item: SubjectComment }): ReactNode {
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const bodyRef = useRef<HTMLParagraphElement>(null);
  const name = displayName(item);
  const body = item.comment !== null && item.comment !== '' ? item.comment : '（无正文）';
  const status = statusShort(item.collectionStatus, 2);
  const time = relTimeText(item.updatedAt);
  useEffect(() => {
    const node = bodyRef.current;
    if (node !== null) setOverflow(node.scrollHeight > node.clientHeight + 1);
  }, [body]);
  return (
    <li className="vCmtCard">
      <header className="vCmtCardHead">
        <span className="vAvatar vAvatarText" aria-hidden="true">{firstChar(name)}</span>
        <span className="vCmtCardName">{name}</span>
        {status === null ? null : <span className="vCmtState">{status}</span>}
        <ScoreChip value={item.rating} />
        {time === null ? null : <span className="vCmtTime">{time}</span>}
      </header>
      <p ref={bodyRef} className={expanded ? 'vCmtCardText' : 'vCmtCardText isClamped'}>{body}</p>
      {overflow ? (
        <button type="button" className="vCmtMore" onClick={() => setExpanded(!expanded)}>
          {expanded ? '收起' : '展开'}
        </button>
      ) : null}
      <footer className="vCmtCardFoot">
        <a className="vCmtLink" href={item.url} target="_blank" rel="noreferrer">查看原帖</a>
        {item.commentTruncated === true
          ? <span className="vCmtCut">{` · 已截断（原文 ${item.commentTotalChars ?? '?'} 字）`}</span>
          : null}
      </footer>
    </li>
  );
}

/** 作品评论视图 */
export function CommentStream({ data }: { data: ToolResultOf<'subject_comments'> }): ReactNode {
  if (data.data.length === 0) return null;
  const source = data.source !== '' ? data.source : DEFAULT_SOURCE;
  const items = data.data.slice(0, COMMENT_SHOW_LIMIT);
  return (
    <>
      <ul className="vCmtCards">
        {items.map((item, index) => <CommentCard key={`${item.id ?? 'x'}-${index}`} item={item} />)}
      </ul>
      <SiteLink data={data} />
      <p className="vSrcRow">{`数据源 ${source}`}</p>
    </>
  );
}
