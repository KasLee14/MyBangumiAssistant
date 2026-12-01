/**
 * 放送日历视图
 *
 * 职责：渲染七列等高周历，含头部口径与截断说明。
 * 边界：只读日历载荷，空结果交给容器。
 */
import type { ReactNode } from 'react';
import type { CalendarDay, ToolResultOf } from '@bgm/contract';
import { dateText, relTimeText, scoreText } from '../../format';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 每列最多显示的条目数 */
const COL_LIMIT = 4;

/** 封面换成小尺寸版本 */
function thumbUrl(src: string | undefined): string | undefined {
  return typeof src === 'string' ? src.replace('/pic/cover/l/', '/pic/cover/s/') : src;
}

/** 一列放送 */
function DayColumn({ day }: { day: CalendarDay }): ReactNode {
  const shown = day.subjects.slice(0, COL_LIMIT);
  const rest = Math.max(0, day.total - shown.length);
  return (
    <li className="vCalCol">
      <span className="vCalDay">{day.weekday.cn ?? '未知'}<b>{day.total}</b></span>
      <ul className="vCalList">
        {shown.map((item, index) => (
          <li className="vCalCard" key={`${item.id ?? 'x'}-${index}`}>
            <a className="vCalLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
              <Poster src={thumbUrl(item.image)} name={item.name} />
              <span className="vCalName">{item.name}</span>
              <span className="vCalScore">{scoreText(item.score) ?? ''}</span>
            </a>
          </li>
        ))}
        {rest > 0 ? <li className="vCalMore">{`+${rest} 部`}</li> : null}
      </ul>
      {day.truncated ? <p className="vSectionNote">{`本组只显示前 ${day.returnedCount} 部`}</p> : null}
    </li>
  );
}

/** 放送日历视图 */
export function Calendar({ data }: { data: ToolResultOf<'calendar'> }): ReactNode {
  if (data.days.every(day => day.subjects.length === 0)) return null;
  const ordered = [...data.days].sort(
    (left, right) => (left.weekday.id ?? 99) - (right.weekday.id ?? 99),
  );
  const title = data.season !== '' ? data.season : '每日放送';
  const updated = relTimeText(data.asOf);
  const range = data.airDateRange;
  return (
    <>
      <div className="vHead">
        <h3 className="vHeadTitle">{title}</h3>
        {updated === null ? null : <span className="vHeadSub">{`更新于 ${updated}`}</span>}
      </div>
      {range === null ? null : (
        <p className="vSectionNote">
          {`放送日期 ${dateText(range.min) ?? ''} 至 ${dateText(range.max) ?? ''}，含旧作重播`}
        </p>
      )}
      <ul className="vCalGrid">
        {ordered.map((day, index) => <DayColumn key={day.weekday.id ?? index} day={day} />)}
      </ul>
      <SiteLink data={data} />
    </>
  );
}
