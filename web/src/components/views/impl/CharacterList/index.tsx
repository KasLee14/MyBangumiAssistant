/**
 * 角色列表视图
 *
 * 职责：渲染角色墙、立绘卡与配音作品行。
 * 边界：只读角色与声优字段，不判空、不做分页。
 */
import type { ReactNode } from 'react';
import type { CharacterSummary, PersonCharacter, SubjectCharacter, ToolResultOf } from '@bgm/contract';
import { TypeTag, TypeText } from '../../parts/Badges';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 角色列表入参 */
export type CharacterListData =
  | ToolResultOf<'character_search'>
  | ToolResultOf<'subject_characters'>
  | ToolResultOf<'person_characters'>;

/** 角色墙卡片 */
function CharacterCard({ item }: { item: CharacterSummary }): ReactNode {
  return (
    <li className="vCharCard">
      <a className="vCharLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={item.image} name={item.name} shape="charRect" fit="contain" />
        <span className="vCharName">{item.name}</span>
        <span className="vCharMeta"><TypeText type={item.type} label={item.typeLabel} /></span>
      </a>
    </li>
  );
}

/** 角色搜索：统一大图网格 */
function searchBody(items: readonly CharacterSummary[]): ReactNode {
  return (
    <ul className="vCharGrid">
      {items.map((item, index) => <CharacterCard key={`${item.id ?? 'x'}-${index}`} item={item} />)}
    </ul>
  );
}

/** 作品角色：立绘卡加声优并列 */
function subjectCharacters(items: readonly SubjectCharacter[]): ReactNode {
  return (
    <ul className="vCharFigList">
      {items.map((item, index) => (
        <li className="vCharFigRow" key={`${item.id ?? 'x'}-${index}`}>
          <Poster src={item.image} name={item.name} shape="figure" fit="contain" />
          <span className="vCharFigBody">
            <span className="vCharFigName">
              <a className="vActorName" href={item.url ?? undefined} target="_blank" rel="noreferrer">{item.name}</a>
              {item.relation === null || item.relation === '' ? null : <span className="vRel">{item.relation}</span>}
            </span>
            {item.actors.length === 0 ? null : (
              <span className="vCharFigMeta">{`CV ${item.actors.map(actor => actor.name).join(' / ')}`}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** 配音角色：立绘加作品行 */
function personCharacters(items: readonly PersonCharacter[]): ReactNode {
  return (
    <ul className="vCharFigList">
      {items.map((item, index) => {
        const subject = item.subject;
        const title = subject.nameCn !== null && subject.nameCn !== '' ? subject.nameCn : subject.name;
        return (
          <li className="vCharFigRow" key={`${item.character.id ?? 'x'}-${index}`}>
            <Poster src={item.character.image} name={item.character.name} shape="figure" fit="contain" />
            <span className="vCharFigBody">
              <span className="vCharFigName">
                <a className="vActorName" href={item.character.url ?? undefined} target="_blank" rel="noreferrer">
                  {item.character.name}
                </a>
                {item.staff === null || item.staff === '' ? null : <span className="vRel">{item.staff}</span>}
              </span>
              <span className="vCharFigWork">
                <a className="vSubjectLink" href={subject.url ?? undefined} target="_blank" rel="noreferrer">{title}</a>
                <TypeTag type={subject.type} label={subject.typeLabel} />
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** 角色列表视图 */
export function CharacterList({ data }: { data: CharacterListData }): ReactNode {
  if (data.data.length === 0) return null;
  return (
    <>
      {data.kind === 'character_search' ? searchBody(data.data) : null}
      {data.kind === 'subject_characters' ? subjectCharacters(data.data) : null}
      {data.kind === 'person_characters' ? personCharacters(data.data) : null}
      <SiteLink data={data} />
    </>
  );
}
