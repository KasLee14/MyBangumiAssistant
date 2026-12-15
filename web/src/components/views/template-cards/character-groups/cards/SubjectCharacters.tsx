/**
 * 角色与声优
 *
 * 职责：把作品角色映射成按定位分组的角色条目。
 * 边界：只拼分组键与说明，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { CharacterActor, ToolResultOf } from '@bgm/contract';

import { CharacterGroupsTemplate } from '../CharacterGroupsTemplate';
import type { CharacterGroupItem, CharacterNote } from '../types';

/** 声优文本，无声优返回 null */
function actorsText(actors: readonly CharacterActor[]): string | null {
  const names = actors.map(actor => actor.name).filter(name => name !== '');
  return names.length === 0 ? null : `CV ${names.join(' / ')}`;
}

/** 声优文本转说明行 */
function noteOf(actors: readonly CharacterActor[]): CharacterNote | null {
  const text = actorsText(actors);
  return text === null ? null : { kind: 'text', text };
}

/** 角色与声优视图 */
export function SubjectCharacters({
  data
}: {
  data: ToolResultOf<'subject_characters'>;
}): ReactNode {
  const items: CharacterGroupItem[] = data.data.map(item => ({
    id: item.id,
    name: item.name,
    image: item.image,
    url: item.url,
    group: item.relation,
    note: noteOf(item.actors)
  }));
  return (
    <CharacterGroupsTemplate
      items={items}
      order={['主角', '配角', '闲角']}
      fallbackGroup="其他"
      minorGroups={['闲角', '其他']}
      footer={{ data }}
    />
  );
}
