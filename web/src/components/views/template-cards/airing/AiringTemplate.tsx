/**
 * 放送表模板
 *
 * 职责：渲染七列周历或聚焦的单日卡片栅格。
 * 边界：只消费放送日，不判空、不排序放送日。
 */
import type { ReactNode } from 'react';

import { scoreText } from '../../format';
import { Poster } from '../../parts/Poster';
import { SiteFooter } from '../../parts/SiteLink';
import type { AiringDay, AiringItem, AiringTemplateProps } from './types';

/** 每列默认最多显示的条目数 */
const COL_LIMIT = 3;

/** 封面换到 c 档：150×212，够列宽且只有几 KB */
function coverUrl(src: string | undefined): string | undefined {
  return typeof src === 'string' ? src.replace('/pic/cover/l/', '/pic/cover/c/') : src;
}

/** 周几：星期X 缩成 周X */
function weekdayText(cn: string | null): string {
  return (cn ?? '未知').replace('星期', '周');
}

/** 按评分从高到低排序，缺失垫底 */
function rankByScore(items: readonly AiringItem[]): AiringItem[] {
  return [...items].sort((left, right) => (right.score ?? -1) - (left.score ?? -1));
}

/** 中文名优先，缺失回退原名 */
function titleOf(item: AiringItem): string {
  const cn = item.nameCn;
  return cn !== null && cn !== undefined && cn !== '' ? cn : item.name;
}

/** 一张放送卡 */
function AirCard({ item }: { item: AiringItem }): ReactNode {
  const score = scoreText(item.score);
  return (
    <li className="vCalCard">
      <a className="vCalLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <span className="vCalCover">
          <Poster src={coverUrl(item.image)} name={item.name} />
          {score === null ? null : <span className="vCalScore">{score}</span>}
        </span>
        <span className="vCalName">{titleOf(item)}</span>
      </a>
    </li>
  );
}

/** 一列放送 */
function DayColumn({ day, cap }: { day: AiringDay; cap: number }): ReactNode {
  const shown = rankByScore(day.items).slice(0, cap);
  return (
    <li className="vCalCol">
      <span className="vCalDay">{weekdayText(day.weekday)}</span>
      <ul className="vCalList">
        {shown.map((item, index) => (
          <AirCard key={`${item.id ?? 'x'}-${index}`} item={item} />
        ))}
      </ul>
    </li>
  );
}

/** 单日栅格 */
function DayBoard({ day }: { day: AiringDay }): ReactNode {
  return (
    <ul className="vCalGrid vCalGridDense" data-single="1">
      {rankByScore(day.items).map((item, index) => (
        <AirCard key={`${item.id ?? 'x'}-${index}`} item={item} />
      ))}
    </ul>
  );
}

/** 放送表模板 */
export function AiringTemplate({
  days,
  mode,
  title,
  cap = COL_LIMIT,
  footer
}: AiringTemplateProps): ReactNode {
  const head = (
    <div className="vCalHead">
      <h3 className="vCalHeadTitle">{title}</h3>
    </div>
  );
  if (mode === 'single') {
    const day = days[0];
    if (day === undefined) return null;
    return (
      <>
        {head}
        <DayBoard day={day} />
        <SiteFooter footer={footer} />
      </>
    );
  }
  return (
    <>
      {head}
      <ul className="vCalGrid vCalGridDense">
        {days.map((day, index) => (
          <DayColumn key={day.weekday ?? index} day={day} cap={cap} />
        ))}
      </ul>
      <SiteFooter footer={footer} />
    </>
  );
}
