/**
 * 放送日历视图
 *
 * 职责：渲染七列周历或聚焦的单日卡片栅格，每天按评分取前三。
 * 边界：只读日历载荷，空结果交给容器。
 */
import type { ReactNode } from 'react';
import type { CalendarDay, SubjectSummary, ToolResultOf } from '@bgm/contract';
import { dateText, relTimeText, scoreText } from '../../format';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 每列最多显示的条目数 */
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
function rankByScore(items: readonly SubjectSummary[]): SubjectSummary[] {
  return [...items].sort((left, right) => (right.score ?? -1) - (left.score ?? -1));
}

/** 一张放送卡 */
function AirCard({ item }: { item: SubjectSummary }): ReactNode {
  return (
    <li className="vCalCard">
      <a className="vCalLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={coverUrl(item.image)} name={item.name} />
        <span className="vCalName">{item.name}</span>
        <span className="vCalScore">{scoreText(item.score) ?? ''}</span>
      </a>
    </li>
  );
}

/** 一列放送 */
function DayColumn({ day }: { day: CalendarDay }): ReactNode {
  const shown = rankByScore(day.subjects).slice(0, COL_LIMIT);
  const rest = Math.max(0, day.total - shown.length);
  return (
    <li className="vCalCol">
      <span className="vCalDay">{weekdayText(day.weekday.cn)}</span>
      <ul className="vCalList">
        {shown.map((item, index) => <AirCard key={`${item.id ?? 'x'}-${index}`} item={item} />)}
        {rest > 0 ? <li className="vCalMore">{`+${rest}`}</li> : null}
      </ul>
    </li>
  );
}

/** 单日：当天条目按评分全部铺开 */
function DayBoard({ day }: { day: CalendarDay }): ReactNode {
  return (
    <ul className="vCalGrid vCalGridDense" data-single="1">
      {rankByScore(day.subjects).map((item, index) => <AirCard key={`${item.id ?? 'x'}-${index}`} item={item} />)}
    </ul>
  );
}

/** 放送日历视图 */
export function Calendar({ data }: { data: ToolResultOf<'calendar'> }): ReactNode {
  if (data.days.every(day => day.subjects.length === 0)) return null;
  const title = data.season !== '' ? data.season : '每日放送';
  const focus = data.focus;
  const focused = focus === undefined ? undefined : data.days.find(day => day.weekday.id === focus.weekday);
  if (focused !== undefined) {
    const count = focused.subjects.length;
    return (
      <>
        <div className="vHead">
          <h3 className="vHeadTitle">{title}</h3>
          <span className="vHeadSub">{`${weekdayText(focused.weekday.cn)} · ${count} 部 · 按评分排序`}</span>
        </div>
        <DayBoard day={focused} />
        <SiteLink data={data} />
      </>
    );
  }
  const ordered = [...data.days].sort(
    (left, right) => (left.weekday.id ?? 99) - (right.weekday.id ?? 99),
  );
  const updated = relTimeText(data.asOf);
  const sub = updated === null ? null : `更新于 ${updated} · 每天按评分排序前 ${COL_LIMIT}`;
  const range = data.airDateRange;
  return (
    <>
      <div className="vHead">
        <h3 className="vHeadTitle">{title}</h3>
        {sub === null ? null : <span className="vHeadSub">{sub}</span>}
      </div>
      {range === null ? null : (
        <p className="vSectionNote">
          {`放送日期 ${dateText(range.min) ?? ''} 至 ${dateText(range.max) ?? ''}，含旧作重播`}
        </p>
      )}
      <ul className="vCalGrid vCalGridDense">
        {ordered.map((day, index) => <DayColumn key={day.weekday.id ?? index} day={day} />)}
      </ul>
      <SiteLink data={data} />
    </>
  );
}
