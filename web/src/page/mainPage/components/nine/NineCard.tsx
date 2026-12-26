/**
 * 作品填表卡片
 *
 * 职责：让四个预设共用填表、选片和导出流程。
 * 边界：草稿按工具与媒介隔离，填表不调用模型。
 */

import { ImagePreview, SegmentedControl, Switch } from '@noir/ui';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';

import type { NineWork, WorkMedium } from '../../../../types/protocol';
import { chooseWork, type Slots } from './board';
import { Caption, Icon } from './Caption';
import {
  changeStructure,
  draftKey,
  presets,
  restoreForm,
  type FormItem,
  type Preset,
  type StructureChange,
  type ToolKey,
  type WorkForm
} from './forms';
import { NinePicker } from './NinePicker';
import { renderForm } from './render';
import { ToolArt } from './ToolArt';

import '../../styles/forms.css';

/** 读取标签页草稿 */
function load(preset: Preset, key: string): WorkForm {
  try {
    return restoreForm(preset, JSON.parse(sessionStorage.getItem(key) ?? 'null'));
  } catch {
    return restoreForm(preset, null);
  }
}

/** 切换预设或媒介时重建表单 */
export function NineCard({ tool }: { tool: ToolKey }): ReactNode {
  const [medium, select] = useState<WorkMedium>('anime');
  const preset = presets.find(p => p.key === tool)!;
  const key = draftKey(tool, medium);
  return <Board key={key} preset={preset} boardKey={key} medium={medium} onMedia={select} />;
}

/** 编辑作品表并导出图片 */
function Board({
  preset,
  boardKey,
  medium,
  onMedia
}: {
  preset: Preset;
  boardKey: string;
  medium: WorkMedium;
  onMedia: (medium: WorkMedium) => void;
}): ReactNode {
  const editable = preset.key === 'custom',
    plain = preset.key === 'nine',
    manga = medium === 'manga';
  const [zoom, setZoom] = useState(false);
  const drag = useRef<number | null>(null);
  const request = useRef<AbortController | null>(null);
  const [form, set] = useState(() => load(preset, boardKey));
  const { title, items } = form;
  const slots = items.map(t => t.work),
    total = slots.filter(Boolean).length;
  const [prev, history] = useState<WorkForm[]>([]),
    [editing, edit] = useState<number | 'title' | null>(null);
  const [slot, pick] = useState<number | null>(null),
    [info, notify] = useState('');
  const [output, preview] = useState(''),
    [busy, wait] = useState(''),
    [names, toggle] = useState(true);
  useEffect(() => {
    try {
      sessionStorage.setItem(boardKey, JSON.stringify(form));
    } catch {
      return;
    }
  }, [boardKey, form]);
  useEffect(() => () => request.current?.abort(), []);
  function apply(next: WorkForm): void {
    if (next !== form) {
      history(p => [...p.slice(-29), form]);
      set(next);
    }
    notify('');
    pick(null);
    edit(null);
  }
  function fill(next: Slots): void {
    if (slots.every((w, i) => w?.id === next[i]?.id)) {
      pick(null);
      return;
    }
    apply({ ...form, items: items.map((it, i) => ({ ...it, work: next[i] ?? null })) });
  }
  function put(i: number, x: NineWork | null): void {
    fill(chooseWork(slots, i, x));
  }
  function undo(): void {
    const before = prev.at(-1);
    if (!before) return;
    set(before);
    history(prev.slice(0, -1));
    notify('');
    edit(null);
  }
  function change(action: StructureChange): void {
    const next = changeStructure(preset, form, action);
    apply(next);
    if (action.kind === 'add') edit(next.items.at(-1)!.id);
  }
  function caption(id: number | 'title', value: string, field: string): ReactNode {
    return (
      <Caption
        value={value}
        field={field}
        editable={editable}
        disabled={!!busy}
        editing={editing === id}
        start={() => edit(id)}
        cancel={() => edit(null)}
        save={text => change({ kind: 'rename', id, value: text })}
        remove={
          id !== 'title' && items.length > 1 ? () => change({ kind: 'remove', id }) : undefined
        }
      />
    );
  }
  function generate(): void {
    if (request.current || slot !== null || output || editing !== null) return;
    const controller = new AbortController();
    request.current = controller;
    const signal = controller.signal;
    wait('正在生成图片…');
    notify('');
    const job = renderForm(form, names, plain, signal).then(image => {
      if (!signal.aborted) preview(image);
    });
    void job
      .catch(() => {
        if (!signal.aborted) notify('生成失败，请重试或更换封面。');
      })
      .finally(() => {
        if (request.current === controller) {
          request.current = null;
          wait('');
        }
      });
  }
  function cover(it: FormItem, i: number): ReactNode {
    const work = it.work;
    return (
      <button
        type="button"
        className="coverPick"
        disabled={!!busy}
        aria-label={'第 ' + (i + 1) + ' 格 · ' + (it.label || (work?.name ?? '选择作品'))}
        onClick={() => pick(i)}
        draggable={!!work && !busy}
        onDragStart={e => {
          drag.current = i;
          e.dataTransfer.setData('text/plain', String(i));
        }}
        onDragEnd={() => {
          drag.current = null;
        }}
        onDragOver={e => {
          if (drag.current !== null) e.preventDefault();
        }}
        onDrop={e => {
          e.preventDefault();
          if (drag.current !== null && drag.current !== i && !busy)
            put(i, slots[drag.current] ?? null);
          drag.current = null;
        }}
      >
        {work ? (
          <>
            <img referrerPolicy="no-referrer" src={work.image} alt={work.name} draggable={false} />
            {names && <small>{work.name}</small>}
          </>
        ) : (
          <span>＋</span>
        )}
      </button>
    );
  }
  return (
    <div className="nineThread workForm">
      <article className={'workCard ' + (plain ? 'plainGrid' : '')} data-tool={preset.key}>
        <div className="workIntro">
          <div className="workArt">
            <ToolArt preset={preset} names={names} form={form} />
          </div>
          <div className="workHeading">
            <header>{output ? <strong>{title}</strong> : caption('title', title, '标题')}</header>
          </div>
          {!output && (
            <>
              {plain && (
                <SegmentedControl
                  className="booktabs"
                  label="作品类型"
                  value={manga ? 'manga' : 'anime'}
                  items={[
                    { label: '动画', value: 'anime', disabled: !!busy },
                    { label: '漫画', value: 'manga', disabled: !!busy }
                  ]}
                  onValueChange={v => onMedia(v === 'manga' ? 'manga' : 'anime')}
                />
              )}

              <div className="workProgress">
                <div>
                  已选作品{' '}
                  <b>
                    {total} / {items.length}
                  </b>
                </div>
                <progress aria-label="已选作品" value={total} max={items.length} />
              </div>
            </>
          )}
        </div>
        <div className="workSheet">
          {output ? (
            <>
              <button className="nineResult" onClick={() => setZoom(true)}>
                <img src={output} alt={title} />
              </button>
              <ImagePreview
                open={zoom}
                title={title}
                closeOnImageClick
                onClose={() => setZoom(false)}
              >
                <img src={output} alt={title} />
              </ImagePreview>
            </>
          ) : (
            <>
              <strong className="sheetTitle">{title}</strong>
              <section className={plain ? 'nineGrid' : 'workGrid'}>
                {items.map((it, i) =>
                  plain ? (
                    <Fragment key={it.id}>{cover(it, i)}</Fragment>
                  ) : (
                    <div className="formTile" key={it.id}>
                      <div className="itemCaption">
                        {caption(it.id, it.label, '第 ' + (i + 1) + ' 项的小标题')}
                      </div>
                      {cover(it, i)}
                    </div>
                  )
                )}
              </section>
              {editable && (
                <button
                  className="addRow"
                  type="button"
                  disabled={!!busy}
                  onClick={() => change({ kind: 'add' })}
                >
                  <Icon name="add" />
                  添加一项
                </button>
              )}
            </>
          )}
        </div>
        <div className="workActions">
          {output ? (
            <footer>
              <button onClick={() => preview('')}>继续编辑</button>
              <a className="ninePrimary" href={output} download={title + '.png'}>
                保存图片
              </a>
            </footer>
          ) : (
            <>
              {(busy || info) && (
                <div role="status" className="nineFeedback">
                  {busy || info}
                  {busy && (
                    <button
                      type="button"
                      onClick={() => {
                        request.current?.abort();
                        request.current = null;
                        wait('');
                      }}
                    >
                      取消
                    </button>
                  )}
                </div>
              )}
              <footer>
                <Switch disabled={!!busy} checked={names} onCheckedChange={toggle}>
                  显示片名
                </Switch>
                <button disabled={!prev.length || !!busy} onClick={undo}>
                  撤回
                </button>
                <button disabled={!total || !!busy} onClick={() => fill(items.map(() => null))}>
                  清空
                </button>
                <button
                  className="ninePrimary"
                  disabled={!!busy || !total || (plain && total !== items.length)}
                  onClick={generate}
                >
                  生成图片
                </button>
              </footer>
            </>
          )}
        </div>
      </article>
      {slot !== null && (
        <NinePicker
          slot={slot}
          topic={items[slot]?.label ?? ''}
          medium={medium}
          slots={slots}
          close={() => pick(null)}
          choose={w => put(slot, w)}
        />
      )}
    </div>
  );
}
