/**
 * 角色分组零件
 *
 * 职责：渲染组头、立绘卡、名单行与胶囊。
 * 边界：只排版角色与说明，不分组、不排序。
 */
import type { ReactNode } from 'react';

import { TypeTag } from '../../parts/Badges';
import { Poster } from '../../parts/Poster';
import type { CharacterGroupItem, CharacterNote } from './types';

/** 组头：名与条数 */
export function GroupHead({ title, count }: { title: string; count: number }): ReactNode {
  return (
    <div className="vCharGroupHead">
      {title}
      <span className="vGroupCount">{count}</span>
    </div>
  );
}

/** 说明行：按密度取不同容器 */
function Note({
  note,
  density
}: {
  note: CharacterNote | null | undefined;
  density: 'lead' | 'line' | 'chip';
}): ReactNode {
  if (note === null || note === undefined) return null;
  if (density === 'chip') {
    return note.kind === 'text' ? <span className="vCharChipNote">{note.text}</span> : null;
  }
  if (note.kind === 'text') {
    return density === 'lead' ? (
      <span className="vCharLeadNote">
        <span className="vCharLeadCv">{note.text}</span>
      </span>
    ) : (
      <span className="vCharLineNote">
        <span className="vCharLineCv">{note.text}</span>
      </span>
    );
  }
  const link = (
    <a
      className={density === 'lead' ? 'vCharLeadWork' : 'vCharLineWork'}
      href={note.url ?? undefined}
      target="_blank"
      rel="noreferrer"
    >
      {note.title}
    </a>
  );
  const tag = <TypeTag type={note.type} label={note.typeLabel} />;
  return density === 'lead' ? (
    <span className="vCharLeadNote">
      <span className="vCharLeadWorks">
        {link}
        {tag}
      </span>
    </span>
  ) : (
    <span className="vCharLineNote">
      {link}
      {tag}
    </span>
  );
}

/** 立绘卡 */
export function CharLead({ item }: { item: CharacterGroupItem }): ReactNode {
  return (
    <li className="vCharLead">
      <a className="vCharLeadLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={item.image} name={item.name} shape="figure" fit="contain" />
        <span className="vCharLeadName">{item.name}</span>
      </a>
      <Note note={item.note} density="lead" />
    </li>
  );
}

/** 名单行 */
export function CharLine({ item }: { item: CharacterGroupItem }): ReactNode {
  return (
    <li className="vCharLine">
      <a
        className="vMediaLink vCharLineMedia"
        href={item.url ?? undefined}
        target="_blank"
        rel="noreferrer"
      >
        <Poster src={item.image} name={item.name} shape="figure" fit="contain" />
      </a>
      <a className="vCharLineName" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        {item.name}
      </a>
      <Note note={item.note} density="line" />
    </li>
  );
}

/** 胶囊行 */
export function CharChip({ item }: { item: CharacterGroupItem }): ReactNode {
  return (
    <li className="vCharChip">
      <a className="vCharChipName" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        {item.name}
      </a>
      <Note note={item.note} density="chip" />
    </li>
  );
}
