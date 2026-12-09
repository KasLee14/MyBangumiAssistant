/**
 * 配音角色
 *
 * 职责：把声优作品映射成按定位分组的角色条目。
 * 边界：只拼分组键与说明，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { PersonCharacter, ToolResultOf } from '@bgm/contract';

import { CharacterGroupsTemplate } from '../CharacterGroupsTemplate';
import type { CharacterGroupItem } from '../types';

/** 作品名：优先中文名 */
function subjectTitle(subject: PersonCharacter['subject']): string {
  return subject.nameCn !== null && subject.nameCn !== '' ? subject.nameCn : subject.name;
}

/** 配音角色视图 */
export function PersonCharacters({ data }: { data: ToolResultOf<'person_characters'> }): ReactNode {
  const items: CharacterGroupItem[] = data.data.map(row => ({
    id: row.character.id,
    name: row.character.name,
    image: row.character.image,
    url: row.character.url,
    group: row.staff,
    note: {
      kind: 'work' as const,
      title: subjectTitle(row.subject),
      url: row.subject.url,
      type: row.subject.type,
      typeLabel: row.subject.typeLabel
    }
  }));
  return (
    <CharacterGroupsTemplate
      items={items}
      order={['主角', '配角', '闲角']}
      fallbackGroup="其他"
      footer={{ data }}
    />
  );
}
