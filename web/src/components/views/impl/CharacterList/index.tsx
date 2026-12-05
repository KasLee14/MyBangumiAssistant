/**
 * 角色列表视图
 *
 * 职责：渲染角色卡片、横条卡、立绘卡与配音作品行。
 * 边界：只读角色与声优字段，不判空、不做分页。
 */
import type { ReactNode } from 'react';
import type { CharacterSummary, PersonCharacter, SubjectCharacter, ToolResultOf } from '@bgm/contract';
import { characterTypeText } from '../../format';
import { TypeTag } from '../../parts/Badges';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 角色列表入参 */
export type CharacterListData =
  | ToolResultOf<'character_search'>
  | ToolResultOf<'subject_characters'>
  | ToolResultOf<'person_characters'>;

/** 多角色结果走横条卡的阈值 */
const CARD_LIMIT = 4;

/** 角色类型文本，缺类型标签退回枚举 */
function typeText(item: CharacterSummary): string | null {
  if (item.typeLabel !== null && item.typeLabel !== '') return item.typeLabel;
  return characterTypeText(item.type);
}

/** 卡片网格里的角色 */
function CharacterCard({ item }: { item: CharacterSummary }): ReactNode {
  const role = typeText(item);
  return (
    <li className="vCard">
      <a className="vCardLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={item.image} name={item.name} shape="charRect" fit="contain" />
        <span className="vCardBody">
          <span className="vCardName">{item.name}</span>
          {role === null ? null : <span className="vCardCn">{role}</span>}
        </span>
      </a>
    </li>
  );
}

/** 横条卡里的角色 */
function CharacterStrip({ item }: { item: CharacterSummary }): ReactNode {
  const role = typeText(item);
  return (
    <li className="vStrip">
      <a className="vStripLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={item.image} name={item.name} shape="rectMd" fit="contain" />
        <span className="vStripBody">
          <span className="vStripName">{item.name}</span>
          {role === null ? null : <span className="vStripMeta">{role}</span>}
        </span>
      </a>
    </li>
  );
}

/** 角色搜索：少量卡片网格，多量横条卡 */
function searchBody(items: readonly CharacterSummary[]): ReactNode {
  if (items.length <= CARD_LIMIT) {
    return (
      <ul className="vGrid" data-cols="4">
        {items.map((item, index) => <CharacterCard key={`${item.id ?? 'x'}-${index}`} item={item} />)}
      </ul>
    );
  }
  return (
    <ul className="vStrips">
      {items.map((item, index) => <CharacterStrip key={`${item.id ?? 'x'}-${index}`} item={item} />)}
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
