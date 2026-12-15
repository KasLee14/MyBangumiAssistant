/**
 * 文本外链
 *
 * 职责：把文本里的裸地址切成文本与外链两种片段。
 * 边界：只认 http(s) 开头到空白或标点为止，其余文本原样输出。
 */
import { Fragment, type ReactNode } from 'react';

/** 地址片段：排除空白、CJK 标点与全角符号 */
const URL_PATTERN = /https?:\/\/[^\s\u3000-\u303f\uff00-\uffef]+/gu;

/** 地址尾部不该算进去的标点 */
const TRAILING = /[.,;:!?)]+$/u;

/** 文本转节点：裸地址渲染成外链 */
export function TextLink({ text }: { text: string }): ReactNode {
  const matched = text.match(URL_PATTERN);
  if (matched === null) return text;
  const parts = text.split(URL_PATTERN);
  return (
    <>
      {parts.map((part, index) => {
        const raw = matched[index];
        if (raw === undefined) return <Fragment key={index}>{part}</Fragment>;
        const url = raw.replace(TRAILING, '');
        const tail = raw.slice(url.length);
        return (
          <Fragment key={index}>
            {part}
            {url === '' ? null : (
              <a className="vSpecLink" href={url} target="_blank" rel="noreferrer">
                {url}
              </a>
            )}
            {tail}
          </Fragment>
        );
      })}
    </>
  );
}
