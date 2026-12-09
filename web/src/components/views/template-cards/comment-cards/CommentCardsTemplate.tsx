/**
 * 评论卡模板
 *
 * 职责：渲染评论卡，长文折叠，头像回作者主页。
 * 边界：只消费评论条目，不判空、不切片。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { readImage } from '../../../content';
import { ScoreChip, Stars } from '../../parts/Badges';
import { SiteFooter } from '../../parts/SiteLink';
import type { CommentCardItem, CommentCardsTemplateProps } from './types';

/** 头像校验的静默上下文 */
const SILENT = { kind: 'CommentAvatar', miss: () => undefined };

/** 取名字首字 */
function firstChar(name: string): string {
  return Array.from(name)[0] ?? '?';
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
function CommentCard({ item }: { item: CommentCardItem }): ReactNode {
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const bodyRef = useRef<HTMLParagraphElement>(null);
  const home = item.home;
  useEffect(() => {
    const node = bodyRef.current;
    if (node !== null) setOverflow(node.scrollHeight > node.clientHeight + 1);
  }, [item.text]);
  return (
    <li className="vCmtCard">
      <header className="vCmtCardHead">
        <CommentAvatar name={item.name} src={item.avatar} url={home} />
        <div className="vCmtIdent">
          <span className="vCmtNameLine">
            {home === null ? (
              <span className="vCmtCardName">{item.name}</span>
            ) : (
              <a className="vCmtCardName" href={home} target="_blank" rel="noreferrer">
                {item.name}
              </a>
            )}
            {item.time === null ? null : <time className="vCmtTime">{item.time}</time>}
          </span>
          <span className="vCmtRateLine">
            {item.status === null ? null : <span className="vCmtState">{item.status}</span>}
            <Stars value={item.rating} />
            <ScoreChip value={item.rating} />
          </span>
        </div>
      </header>
      <p ref={bodyRef} className={expanded ? 'vCmtCardText' : 'vCmtCardText isClamped'}>
        {item.text}
      </p>
      {overflow || item.cutNote !== null ? (
        <div className="vCmtCardFoot">
          {overflow ? (
            <button type="button" className="vCmtMore" onClick={() => setExpanded(!expanded)}>
              {expanded ? '收起' : '展开'}
            </button>
          ) : null}
          {item.cutNote === null ? null : (
            <span className="vCmtCut">{`已截断（${item.cutNote}）`}</span>
          )}
        </div>
      ) : null}
    </li>
  );
}

/** 评论卡模板 */
export function CommentCardsTemplate({ items, footer }: CommentCardsTemplateProps): ReactNode {
  if (items.length === 0) return null;
  return (
    <>
      <ul className="vCmtCards">
        {items.map((item, index) => (
          <CommentCard key={`${item.id ?? 'x'}-${index}`} item={item} />
        ))}
      </ul>
      <SiteFooter footer={footer} />
    </>
  );
}
