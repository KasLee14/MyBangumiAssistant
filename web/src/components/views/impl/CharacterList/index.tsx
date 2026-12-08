/**
 * 角色列表视图
 *
 * 职责：渲染角色头像砖网格、分组立绘卡与名单行。
 * 边界：只读角色与声优字段，不判空、不做分页。
 */
import type { ReactNode } from 'react';

import type {
  CharacterSummary,
  PersonCharacter,
  SubjectCharacter,
  ToolResultOf
} from '@bgm/contract';

import { characterTypeText } from '../../format';
import { TypeTag } from '../../parts/Badges';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';
import { Tile, TileGrid } from '../../parts/Tile';

/** 角色列表入参 */
export type CharacterListData =
  | ToolResultOf<'character_search'>
  | ToolResultOf<'subject_characters'>
  | ToolResultOf<'person_characters'>;

/** 缺定位时的分组名 */
const OTHER_GROUP = '其他';

/** 定位优先级，未列出的排在最后 */
const GROUP_ORDER: readonly string[] = ['主角', '配角', '闲角'];

/** 一个角色分组 */
interface CharGroup<T> {
  /** 组名：定位文本 */
  key: string;
  /** 组内条目，保持接口顺序 */
  items: T[];
}

/** 角色类型文本，缺类型标签退回枚举 */
function typeText(item: CharacterSummary): string | null {
  if (item.typeLabel !== null && item.typeLabel !== '') return item.typeLabel;
  return characterTypeText(item.type);
}

/** 组排序权重，未列出的与「其他」同权 */
function groupRank(key: string): number {
  const index = GROUP_ORDER.indexOf(key);
  return index < 0 ? GROUP_ORDER.length : index;
}

/** 按字段分组并按定位排序，组内保持接口顺序 */
function groupBy<T>(items: readonly T[], keyOf: (item: T) => string | null): CharGroup<T>[] {
  const buckets = new Map<string, T[]>();
  for (const item of items) {
    const raw = keyOf(item);
    const key = raw === null || raw === '' ? OTHER_GROUP : raw;
    const bucket = buckets.get(key);
    if (bucket === undefined) buckets.set(key, [item]);
    else bucket.push(item);
  }
  return [...buckets.entries()]
    .map(([key, list]) => ({ key, items: list }))
    .sort((left, right) => groupRank(left.key) - groupRank(right.key));
}

/** 分组标题：名与条数 */
function GroupHead({ title, count }: { title: string; count: number }): ReactNode {
  return (
    <div className="vCharGroupHead">
      {title}
      <span className="vGroupCount">{count}</span>
    </div>
  );
}

/** 主角卡：立绘加名与一行说明 */
function Lead({
  href,
  src,
  name,
  note
}: {
  href: string | null;
  src?: string | undefined;
  name: string;
  note: ReactNode;
}): ReactNode {
  return (
    <li className="vCharLead">
      <a className="vCharLeadLink" href={href ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={src} name={name} shape="figure" fit="contain" />
        <span className="vCharLeadName">{name}</span>
      </a>
      {note === null ? null : <span className="vCharLeadNote">{note}</span>}
    </li>
  );
}

/** 名单行：小立绘加名与说明 */
function CharLine({
  src,
  name,
  href,
  note
}: {
  src?: string | undefined;
  name: string;
  href: string | null;
  note: ReactNode;
}): ReactNode {
  return (
    <li className="vCharLine">
      <a
        className="vMediaLink vCharLineMedia"
        href={href ?? undefined}
        target="_blank"
        rel="noreferrer"
      >
        <Poster src={src} name={name} shape="figure" fit="contain" />
      </a>
      <a className="vCharLineName" href={href ?? undefined} target="_blank" rel="noreferrer">
        {name}
      </a>
      {note === null ? null : <span className="vCharLineNote">{note}</span>}
    </li>
  );
}

/** 闲角胶囊：名与说明同一行 */
function CharChip({
  href,
  name,
  note
}: {
  href: string | null;
  name: string;
  note: ReactNode;
}): ReactNode {
  return (
    <li className="vCharChip">
      <a className="vCharChipName" href={href ?? undefined} target="_blank" rel="noreferrer">
        {name}
      </a>
      {note === null ? null : <span className="vCharChipNote">{note}</span>}
    </li>
  );
}

/** 声优名单文本，无声优返回 null */
function actorsText(actors: readonly { name: string }[]): string | null {
  const names = actors.map(actor => actor.name).filter(name => name !== '');
  return names.length === 0 ? null : `CV ${names.join(' / ')}`;
}

/** 名单行里的声优文本，无声优返回 null */
function cvNote(actors: readonly { name: string }[]): ReactNode {
  const text = actorsText(actors);
  return text === null ? null : <span className="vCharLineCv">{text}</span>;
}

/** 主角卡里的声优文本，无声优返回 null */
function leadNote(actors: readonly { name: string }[]): ReactNode {
  const text = actorsText(actors);
  return text === null ? null : <span className="vCharLeadCv">{text}</span>;
}

/** 作品名：优先中文名 */
function subjectTitle(subject: PersonCharacter['subject']): string {
  return subject.nameCn !== null && subject.nameCn !== '' ? subject.nameCn : subject.name;
}

/** 角色搜索：头像砖网格 */
function searchBody(items: readonly CharacterSummary[]): ReactNode {
  return (
    <TileGrid>
      {items.map((item, index) => (
        <Tile
          key={`${item.id ?? 'x'}-${index}`}
          url={item.url}
          src={item.image}
          name={item.name}
          meta={typeText(item)}
        />
      ))}
    </TileGrid>
  );
}

/** 作品角色：按定位分组，主角出立绘卡 */
function subjectCharacters(items: readonly SubjectCharacter[]): ReactNode {
  return (
    <>
      {groupBy(items, item => item.relation).map(group => {
        const minor = group.key === '闲角' || group.key === OTHER_GROUP;
        return (
          <section className="vCharGroup" key={group.key}>
            <GroupHead title={group.key} count={group.items.length} />
            {group.key === '主角' ? (
              <ul className="vCharLeads">
                {group.items.map((item, index) => (
                  <Lead
                    key={`${item.id ?? 'x'}-${index}`}
                    href={item.url}
                    src={item.image}
                    name={item.name}
                    note={leadNote(item.actors)}
                  />
                ))}
              </ul>
            ) : minor ? (
              <ul className="vCharChips">
                {group.items.map((item, index) => (
                  <CharChip
                    key={`${item.id ?? 'x'}-${index}`}
                    href={item.url}
                    name={item.name}
                    note={actorsText(item.actors)}
                  />
                ))}
              </ul>
            ) : (
              <ul className="vCharLines">
                {group.items.map((item, index) => (
                  <CharLine
                    key={`${item.id ?? 'x'}-${index}`}
                    src={item.image}
                    name={item.name}
                    href={item.url}
                    note={cvNote(item.actors)}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}

/** 配音角色：按定位分组，主角出立绘卡 */
function personCharacters(items: readonly PersonCharacter[]): ReactNode {
  return (
    <>
      {groupBy(items, item => item.staff).map(group => (
        <section className="vCharGroup" key={group.key}>
          <GroupHead title={group.key} count={group.items.length} />
          {group.key === '主角' ? (
            <ul className="vCharLeads">
              {group.items.map((item, index) => (
                <Lead
                  key={`${item.character.id ?? 'x'}-${index}`}
                  href={item.character.url}
                  src={item.character.image}
                  name={item.character.name}
                  note={
                    <span className="vCharLeadWorks">
                      <a
                        className="vCharLeadWork"
                        href={item.subject.url ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {subjectTitle(item.subject)}
                      </a>
                      <TypeTag type={item.subject.type} label={item.subject.typeLabel} />
                    </span>
                  }
                />
              ))}
            </ul>
          ) : (
            <ul className="vCharLines">
              {group.items.map((item, index) => (
                <CharLine
                  key={`${item.character.id ?? 'x'}-${index}`}
                  src={item.character.image}
                  name={item.character.name}
                  href={item.character.url}
                  note={
                    <>
                      <a
                        className="vCharLineWork"
                        href={item.subject.url ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {subjectTitle(item.subject)}
                      </a>
                      <TypeTag type={item.subject.type} label={item.subject.typeLabel} />
                    </>
                  }
                />
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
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
