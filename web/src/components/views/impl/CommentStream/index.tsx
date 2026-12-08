/**
 * 作品评论视图
 *
 * 职责：渲染评论卡，长文折叠，头像与名字回作者主页。
 * 边界：只读评论载荷，空结果交给容器。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

import type { SubjectComment, ToolResultOf } from '@bgm/contract';
import { COMMENT_SHOW_LIMIT } from '@bgm/contract';

import { readImage } from '../../../content';
import { relTimeText, statusShort } from '../../format';
import { ScoreChip, Stars } from '../../parts/Badges';
import { SiteLink } from '../../parts/SiteLink';

/** 头像校验的静默上下文 */
const SILENT = { kind: 'CommentAvatar', miss: () => undefined };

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

/** 评论头像：图可用时显示图片，缺失或失败回落首字 */
function CommentAvatar({
  name,
  src,
  url
}: {
  name: string;
  src: string | null;
  url: string | null;
}): ReactNode {
  const [failed, setFailed] = useState(false);
  const image = src === null || failed ? null : (readImage(SILENT, src, 'author.avatar') ?? null);
  const inner =
    image === null ? (
      <span className="vAvatar vAvatarText vCmtAvatar" aria-hidden="true">
        {firstChar(name)}
      </span>
    ) : (
      <span className="vAvatar vCmtAvatar">
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => {
            setFailed(true);
          }}
        />
      </span>
    );
  if (url === null) return inner;
  return (
    <a
      className="vCmtAvatarLink"
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`${name} 的主页`}
    >
      {inner}
    </a>
  );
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
  const home = item.author.url;
  const cut = item.commentTruncated === true ? `原文 ${item.commentTotalChars ?? '?'} 字` : null;
  useEffect(() => {
    const node = bodyRef.current;
    if (node !== null) setOverflow(node.scrollHeight > node.clientHeight + 1);
  }, [body]);
  return (
    <li className="vCmtCard">
      <header className="vCmtCardHead">
        <CommentAvatar name={name} src={item.author.avatar} url={home} />
        <div className="vCmtIdent">
          <span className="vCmtNameLine">
            {home === null ? (
              <span className="vCmtCardName">{name}</span>
            ) : (
              <a className="vCmtCardName" href={home} target="_blank" rel="noreferrer">
                {name}
              </a>
            )}
            {time === null ? null : <time className="vCmtTime">{time}</time>}
          </span>
          <span className="vCmtRateLine">
            {status === null ? null : <span className="vCmtState">{status}</span>}
            <Stars value={item.rating} />
            <ScoreChip value={item.rating} />
          </span>
        </div>
      </header>
      <p ref={bodyRef} className={expanded ? 'vCmtCardText' : 'vCmtCardText isClamped'}>
        {body}
      </p>
      {overflow || cut !== null ? (
        <div className="vCmtCardFoot">
          {overflow ? (
            <button type="button" className="vCmtMore" onClick={() => setExpanded(!expanded)}>
              {expanded ? '收起' : '展开'}
            </button>
          ) : null}
          {cut === null ? null : <span className="vCmtCut">{`已截断（${cut}）`}</span>}
        </div>
      ) : null}
    </li>
  );
}

/** 作品评论视图 */
export function CommentStream({ data }: { data: ToolResultOf<'subject_comments'> }): ReactNode {
  if (data.data.length === 0) return null;
  const items = data.data.slice(0, COMMENT_SHOW_LIMIT);
  return (
    <>
      <ul className="vCmtCards">
        {items.map((item, index) => (
          <CommentCard key={`${item.id ?? 'x'}-${index}`} item={item} />
        ))}
      </ul>
      <SiteLink data={data} />
    </>
  );
}
