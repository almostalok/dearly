import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Monitor,
  Smartphone,
  Play,
  Cloud,
  Plus,
  Minus,
  ChevronUp,
  ChevronDown,
  Copy,
  Trash2,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  X,
  Settings2,
} from "lucide-react";
import Moveable from "react-moveable";
import Selecto from "react-selecto";
import {
  Doc,
  Section,
  Item,
  Box,
  art,
  uid,
  item,
  pic,
  geometry,
  copyItems,
  catalog,
  fonts,
  actions,
  animations,
} from "./model";
import { useBook, persist } from "./store";
import { Face, Paper, position } from "./render";
function options(
  list: string[],
  value: string | undefined,
  update: (s: string) => void,
) {
  return (
    <select value={value || list[0]} onChange={(e) => update(e.target.value)}>
      {list.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  );
}
const tabs = [
  "Elements",
  "Layers",
  "Sections",
  "Uploads",
  "Music",
  "Templates",
  "Style",
];
export default function Editor({
  doc: d,
  start,
  preview,
  publish,
  cloud,
}: {
  doc: Doc;
  start: (n: number) => void;
  preview: () => void;
  publish: () => void;
  cloud: () => void;
}) {
  const { change, undo, redo, past, future } = useBook();
  const [idx, jump] = useState(0),
    [ids, select] = useState<string[]>([]),
    [tab, show] = useState("Elements"),
    [wide, device] = useState(false),
    [zoom, scale] = useState(1),
    [saved, status] = useState("Saving…"),
    [inline, type] = useState(""),
    [live, play] = useState(false),
    [sheet, expand] = useState(false),
    [targets, target] = useState<HTMLElement[]>([]),
    [width, measure] = useState(390);
  const stage = useRef<HTMLDivElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    move = useRef<Moveable>(null);
  const n = Math.min(idx, d.sections.length - 1),
    s = d.sections[n],
    items = s.items,
    selected = items.filter((i) => ids.includes(i.id)),
    i = selected.at(-1);
  const ratio = width / 390;
  function update(p: Partial<Doc>) {
    change({ ...d, ...p });
  }
  function section(p: Partial<Section>) {
    update({ sections: d.sections.map((a) => (a === s ? { ...s, ...p } : a)) });
  }
  function list(items: Item[]) {
    section({ items });
  }
  function patch(p: Partial<Item>, force = false) {
    list(
      items.map((a) =>
        ids.includes(a.id) && (!a.locked || force) ? { ...a, ...p } : a,
      ),
    );
  }
  function add(a: Item) {
    list([...items, a]);
    select([a.id]);
    expand(false);
  }
  function duplicate() {
    const copy = copyItems(selected, 12);
    list([...items, ...copy]);
    select(copy.map((a) => a.id));
  }
  function remove() {
    list(items.filter((a) => !ids.includes(a.id) || a.locked));
    select([]);
  }
  function selectGroup(arr: string[]) {
    const groups = items
      .filter((a) => arr.includes(a.id) && a.group)
      .map((a) => a.group);
    select(
      items
        .filter(
          (a) => arr.includes(a.id) || (a.group && groups.includes(a.group)),
        )
        .map((a) => a.id),
    );
  }
  function goto(index: number) {
    jump(index);
    select([]);
    expand(false);
    scroll.current?.scrollTo(0, 0);
  }
  function reorder<T>(arr: T[], a: number, b: number) {
    const copy = arr.slice();
    copy.splice(b, 0, ...copy.splice(a, 1));
    return copy;
  }
  function changeBox(a: Item, b: Partial<Box>) {
    return wide
      ? { ...a, desktop: { ...geometry(a, true), ...b } }
      : { ...a, ...b };
  }
  function numeric(
    label: string,
    v: number,
    fn: (x: number) => void,
    min = -1000,
    max = 2000,
    step = 1,
  ) {
    return (
      <label key={label}>
        {label}
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={Number(v.toFixed(2))}
          onChange={(e) =>
            fn(Math.max(min, Math.min(max, Number(e.target.value))))
          }
        />
      </label>
    );
  }
  function groupOrSingle(e: any) {
    return e.events || [e];
  }
  function paint(e: any) {
    for (const event of groupOrSingle(e)) {
      const a = event.target as HTMLElement;
      const drag = event.drag || event;
      const [dx, dy] = drag.beforeTranslate || [0, 0];
      a.dataset.dx = String(dx);
      a.dataset.dy = String(dy);
      if (event.width) {
        a.style.width = event.width + "px";
        a.style.height = event.height + "px";
      }
      if (event.beforeRotate != null)
        a.dataset.rotation = String(event.beforeRotate);
      a.style.transform =
        "translate(" +
        dx +
        "px," +
        dy +
        "px) rotate(" +
        (a.dataset.rotation || a.dataset.angle) +
        "deg)";
    }
  }
  function finish() {
    if (!targets.some((t) => t.dataset.dx != null)) return;
    const next = items.map((a) => {
      const el = targets.find((t) => t.dataset.id === a.id);
      if (!el) return a;
      const b = geometry(a, wide),
        box = {
          x: b.x + Number(el.dataset.dx || 0) / ratio,
          y: b.y + Number(el.dataset.dy || 0) / ratio,
          w: parseFloat(getComputedStyle(el).width) / ratio,
          h: parseFloat(getComputedStyle(el).height) / ratio,
          r: Number(el.dataset.rotation ?? b.r),
        };
      delete el.dataset.dx;
      delete el.dataset.dy;
      delete el.dataset.rotation;
      Object.assign(el.style, position(box as Item, false));
      return changeBox(a, box);
    });
    list(next);
  }
  useEffect(() => {
    status("Saving…");
    let active = true;
    persist(d)
      .then(() => active && status("Saved locally"))
      .catch(() => active && status("Save failed"));
    return () => {
      active = false;
    };
  }, [d]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() =>
      measure(stage.current!.clientWidth),
    );
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    target(
      Array.from(
        stage.current!.querySelectorAll<HTMLElement>(".editable"),
      ).filter((a) => ids.includes(a.dataset.id!)),
    );
    move.current?.updateRect();
  }, [ids, d, wide, width, n, inline, live]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.target as Element)?.closest(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
      if (ctrl && e.key === "y") {
        e.preventDefault();
        redo();
      }
      if (e.key === "Escape") {
        expand(false);
        select([]);
      }
      if (!i) return;
      if (ctrl && e.key === "d") {
        e.preventDefault();
        duplicate();
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove();
      }
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        list(
          items.map((a) => {
            const b = geometry(a, wide);
            return ids.includes(a.id) && !a.locked
              ? changeBox(a, {
                  x:
                    b.x +
                    (e.key === "ArrowRight"
                      ? step
                      : e.key === "ArrowLeft"
                        ? -step
                        : 0),
                  y:
                    b.y +
                    (e.key === "ArrowDown"
                      ? step
                      : e.key === "ArrowUp"
                        ? -step
                        : 0),
                })
              : a;
          }),
        );
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  async function upload(file: File, music = false) {
    try {
      if (file.size > 12000000) throw Error("Choose a file under 12 MB.");
      let src = "";
      if (music) {
        src = await new Promise<string>((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(String(reader.result));
          reader.onerror = rej;
          reader.readAsDataURL(file);
        });
      } else {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement("canvas"),
          k = Math.min(1, 1500 / Math.max(bitmap.width, bitmap.height));
        canvas.width = bitmap.width * k;
        canvas.height = bitmap.height * k;
        canvas
          .getContext("2d")!
          .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        src = canvas.toDataURL("image/webp", 0.87);
        bitmap.close();
      }
      if (music) update({ music: src });
      else if (i?.src && !i.locked) patch({ src, candles: false });
      else add({ ...pic(1, 80, 180, 230, 230, 0, "Cover"), src });
    } catch (e) {
      alert(String(e));
    }
  }
  const style = (
    <>
      <h4>
        Section background{" "}
        <input
          type="color"
          value={s.bg}
          onChange={(e) => section({ bg: e.target.value })}
        />
      </h4>
      {!i ? (
        <p>Select a layer to customize it. Shift-click to select several.</p>
      ) : (
        <>
          <div className="tools">
            <button onClick={duplicate}>
              <Copy />
              Copy
            </button>
            <button onClick={remove}>
              <Trash2 />
              Delete
            </button>
            <button onClick={() => patch({ locked: !i.locked }, true)}>
              {i.locked ? <Unlock /> : <Lock />}
            </button>
            <button onClick={() => patch({ hidden: !i.hidden }, true)}>
              {i.hidden ? <Eye /> : <EyeOff />}
            </button>
          </div>
          {selected.length > 1 && (
            <button
              className="secondary"
              onClick={() => patch({ group: i.group ? undefined : uid() })}
            >
              {i.group ? "Ungroup" : "Group layers"}
            </button>
          )}
          {!i.locked && (
            <>
              {!i.src ? (
                <>
                  <textarea
                    aria-label="Text"
                    value={i.text}
                    onChange={(e) => patch({ text: e.target.value })}
                  />
                  <div className="tools">
                    {options(fonts, i.font, (font) => patch({ font }))}
                    <input
                      aria-label="Color"
                      type="color"
                      value={i.color}
                      onChange={(e) => patch({ color: e.target.value })}
                    />
                  </div>
                  <div className="fields">
                    {numeric(
                      "Font size",
                      i.size,
                      (size) => patch({ size }),
                      6,
                      200,
                    )}
                    {numeric(
                      "Spacing",
                      i.space || 0,
                      (space) => patch({ space }),
                      -10,
                      50,
                    )}
                  </div>
                </>
              ) : (
                <>
                  <label>
                    Replace image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        e.target.files?.[0] && upload(e.target.files[0])
                      }
                    />
                  </label>
                  {options(
                    ["Fit", "Cover", "Polaroid", "Circle", "Arch"],
                    i.frame,
                    (frame) => patch({ frame }),
                  )}
                  <div className="fields">
                    {numeric(
                      "Crop zoom",
                      i.crop || 1,
                      (crop) => patch({ crop }),
                      1,
                      5,
                      0.1,
                    )}
                    {numeric(
                      "Focus %",
                      i.focus ?? 50,
                      (focus) => patch({ focus }),
                      0,
                      100,
                    )}
                  </div>
                </>
              )}
              <details>
                <summary>Position · {wide ? "Desktop" : "Mobile"}</summary>
                <div className="fields">
                  {(["x", "y", "w", "h", "r"] as const).map((k, index) =>
                    numeric(
                      ["Left", "Top", "Width", "Height", "Angle"][index],
                      geometry(i, wide)[k],
                      (v) =>
                        list(
                          items.map((a) =>
                            a === i ? changeBox(a, { [k]: v }) : a,
                          ),
                        ),
                      k === "w" || k === "h" ? 10 : -1000,
                    ),
                  )}
                </div>
                {wide && (
                  <button onClick={() => patch({ desktop: undefined })}>
                    Reset desktop override
                  </button>
                )}
              </details>
              <h4>
                Animation{" "}
                <button onClick={() => play(!live)}>
                  {live ? "Stop" : "Play"}
                </button>
              </h4>
              {options(animations, i.anim, (anim) => patch({ anim }))}
              <div className="fields">
                {numeric(
                  "Duration (s)",
                  i.duration ??
                    (["Float", "Bounce", "Sway"].includes(i.anim) ? 3 : 0.85),
                  (duration) => patch({ duration }),
                  0.1,
                  30,
                  0.1,
                )}
                {numeric(
                  "Delay (s)",
                  i.delay || 0,
                  (delay) => patch({ delay }),
                  0,
                  30,
                  0.1,
                )}
              </div>
              {options(
                ["easeInOut", "easeIn", "easeOut", "linear"],
                i.ease,
                (ease) => patch({ ease }),
              )}
              {options(["Forward", "Reverse"], i.direction, (direction) =>
                patch({ direction }),
              )}
              <label>
                <input
                  type="checkbox"
                  checked={
                    i.repeat ?? ["Float", "Bounce", "Sway"].includes(i.anim)
                  }
                  onChange={(e) => patch({ repeat: e.target.checked })}
                />{" "}
                Repeat
              </label>
              <h4>On tap</h4>
              {options(actions, i.action, (action) =>
                patch({ action, target: "" }),
              )}
              {["Scroll to", "Reveal element"].includes(i.action || "") && (
                <select
                  value={i.target || ""}
                  onChange={(e) => patch({ target: e.target.value })}
                >
                  <option value="">Choose target</option>
                  {i.action === "Scroll to"
                    ? d.sections.map((a, j) => (
                        <option value={a.id} key={a.id}>
                          Section {j + 1}
                        </option>
                      ))
                    : items
                        .filter((a) => a !== i)
                        .map((a, j) => (
                          <option value={a.id} key={a.id}>
                            {a.text || "Image " + (j + 1)}
                          </option>
                        ))}
                </select>
              )}
              {i.action === "Reveal element" && (
                <small>Hide the target in Layers first.</small>
              )}
              {i.action === "Memory" && (
                <textarea
                  value={i.target || ""}
                  onChange={(e) => patch({ target: e.target.value })}
                />
              )}
            </>
          )}
        </>
      )}
    </>
  );
  return (
    <div className="editor">
      <div className="top tools">
        <a href="#projects" title="Back to projects">
          <ArrowLeft />
        </a>
        <input
          aria-label="Project name"
          value={d.name}
          onChange={(e) => update({ name: e.target.value })}
        />
        <button title="Undo" disabled={!past.length} onClick={undo}>
          <Undo2 />
        </button>
        <button title="Redo" disabled={!future.length} onClick={redo}>
          <Redo2 />
        </button>
        <small>{saved}</small>
        <button title="Save to cloud" onClick={cloud}>
          <Cloud />
        </button>
        <button className="secondary" onClick={preview}>
          <Play />
          Preview
        </button>
        <button className="primary small" onClick={publish}>
          Publish
        </button>
      </div>
      <aside className={sheet ? "panel expanded" : "panel"}>
        <div className="tabs">
          {tabs.map((t) => (
            <button
              key={t}
              className={t === tab ? "active" : ""}
              onClick={() => {
                show(t);
                expand(true);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <button className="hidePanel" onClick={() => expand(false)}>
          <X />
        </button>
        {tab === "Style" && style}
        {tab === "Elements" && (
          <>
            <button
              className="primary small"
              onClick={() => add(item("Your text", 250, 38, "#8d2439", "Hand"))}
            >
              <Plus /> Add text
            </button>
            <h4>Stickers & photos</h4>
            <div className="art">
              {[4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 1, 2, 3].map((k) => (
                <button key={k} onClick={() => add(pic(k, 110, 210, 170))}>
                  <img alt={"Add artwork " + k} src={art(k)} />
                </button>
              ))}
            </div>
            <button
              onClick={() =>
                add({ ...item(" ▧▧▧▧▧ ", 210, 24, "#e8ba8e", "Sans"), r: -8 })
              }
            >
              + Decorative tape
            </button>
          </>
        )}
        {tab === "Templates" &&
          catalog.map((a, j) => (
            <button className="secondary" key={j} onClick={() => start(j)}>
              New · {a[0]}
            </button>
          ))}
        {tab === "Layers" &&
          items
            .map((a, j) => (
              <div
                className={
                  "tools layer " + (ids.includes(a.id) ? "active" : "")
                }
                key={a.id}
              >
                <button
                  onClick={(e) =>
                    selectGroup(e.shiftKey ? [...ids, a.id] : [a.id])
                  }
                >
                  {a.hidden ? "◌ " : a.locked ? "🔒 " : ""}
                  {a.text || "Image " + (j + 1)}
                </button>
                <button
                  disabled={j === items.length - 1}
                  onClick={() => list(reorder(items, j, j + 1))}
                >
                  <ChevronUp />
                </button>
                <button
                  disabled={!j}
                  onClick={() => list(reorder(items, j, j - 1))}
                >
                  <ChevronDown />
                </button>
              </div>
            ))
            .reverse()}
        {tab === "Sections" && (
          <>
            {d.sections.map((a, j) => (
              <div
                key={a.id}
                className={"tools layer " + (j === n ? "active" : "")}
              >
                <button onClick={() => goto(j)}>Section {j + 1}</button>
                {[-1, 1].map((v) => (
                  <button
                    key={v}
                    disabled={!d.sections[j + v]}
                    onClick={() => {
                      update({ sections: reorder(d.sections, j, j + v) });
                      goto(j + v);
                    }}
                  >
                    {v > 0 ? <ChevronDown /> : <ChevronUp />}
                  </button>
                ))}
                <button
                  onClick={() => {
                    update({
                      sections: [
                        ...d.sections,
                        { ...a, id: uid(), items: copyItems(a.items) },
                      ],
                    });
                    goto(d.sections.length);
                  }}
                >
                  <Copy />
                </button>
                <button
                  disabled={d.sections.length === 1}
                  onClick={() => {
                    update({ sections: d.sections.filter((z) => z !== a) });
                    goto(0);
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            <button
              className="secondary"
              onClick={() => {
                update({
                  sections: [...d.sections, { id: uid(), bg: s.bg, items: [] }],
                });
                goto(d.sections.length);
              }}
            >
              + Add section
            </button>
          </>
        )}
        {(tab === "Uploads" || tab === "Music") && (
          <>
            <label>
              {tab === "Music"
                ? "Add a song"
                : i?.src
                  ? "Replace selected image"
                  : "Add an image"}
              <input
                type="file"
                key={tab}
                accept={tab === "Music" ? "audio/*" : "image/*"}
                onChange={(e) =>
                  e.target.files?.[0] &&
                  upload(e.target.files[0], tab === "Music")
                }
              />
            </label>
            {tab === "Music" && d.music && (
              <>
                <audio controls src={d.music} />
                <button onClick={() => update({ music: undefined })}>
                  Remove music
                </button>
              </>
            )}
          </>
        )}
      </aside>
      <div className="space" ref={scroll}>
        <div
          ref={stage}
          className="stage"
          style={{
            width: (wide ? 540 : 390) * zoom,
            maxWidth: zoom <= 1 ? "95%" : "none",
          }}
        >
          <Paper section={s} t={d.template}>
            {items
              .filter((a) => !a.hidden)
              .map((a) => (
                <div
                  key={a.id}
                  data-id={a.id}
                  data-angle={geometry(a, wide).r}
                  className={a.locked ? "fixedItem" : "editable"}
                  style={position(a, wide)}
                  onDoubleClick={() => {
                    if (!a.locked && !a.src) {
                      select([a.id]);
                      type(a.id);
                    }
                  }}
                >
                  {inline === a.id ? (
                    <textarea
                      autoFocus
                      defaultValue={a.text}
                      style={{
                        width: "100%",
                        height: "100%",
                        fontSize: a.size * ratio,
                        fontFamily: a.font,
                      }}
                      onBlur={(e) => {
                        list(
                          items.map((x) =>
                            x === a ? { ...a, text: e.target.value } : x,
                          ),
                        );
                        type("");
                      }}
                    />
                  ) : (
                    <Face
                      key={live ? JSON.stringify(a) : "edit"}
                      live={live}
                      i={a}
                    />
                  )}
                </div>
              ))}
          </Paper>
          {!inline && !live && (
            <>
              <Selecto
                container={stage.current || undefined}
                dragContainer={stage.current || undefined}
                selectableTargets={[".editable"]}
                selectByClick
                selectFromInside
                hitRate={0}
                toggleContinueSelect={["shift"]}
                onDragStart={(e) => {
                  const el = e.inputEvent.target;
                  if (
                    move.current?.isMoveableElement(el) ||
                    targets.some((t) => t.contains(el))
                  )
                    e.stop();
                }}
                onSelectEnd={(e) => {
                  selectGroup(e.selected.map((a) => a.dataset.id!));
                  if (e.isDragStart) {
                    e.inputEvent.preventDefault();
                    move.current
                      ?.waitToChangeTarget()
                      .then(() => move.current?.dragStart(e.inputEvent));
                  }
                }}
              />
              <Moveable
                ref={move}
                target={targets}
                origin={false}
                draggable
                resizable
                rotatable
                snappable
                snapDirections={{
                  top: true,
                  bottom: true,
                  left: true,
                  right: true,
                  center: true,
                  middle: true,
                }}
                verticalGuidelines={[0, width / 2, width]}
                horizontalGuidelines={[0, 310 * ratio, 620 * ratio]}
                onClick={(e) => {
                  if (e.isDouble && i && !i.src) type(i.id);
                }}
                onDrag={paint}
                onDragGroup={paint}
                onResize={paint}
                onResizeGroup={paint}
                onRotate={paint}
                onRotateGroup={paint}
                onDragEnd={finish}
                onDragGroupEnd={finish}
                onResizeEnd={finish}
                onResizeGroupEnd={finish}
                onRotateEnd={finish}
                onRotateGroupEnd={finish}
              />
            </>
          )}
        </div>
      </div>
      <aside className="panel rightPanel">{style}</aside>
      <div className="bottom tools">
        <button onClick={() => device(!wide)} title="Switch device">
          {wide ? <Monitor /> : <Smartphone />}
        </button>
        <button disabled={!n} onClick={() => goto(n - 1)}>
          <ChevronUp />
        </button>
        {n + 1}/{d.sections.length}
        <button
          disabled={n === d.sections.length - 1}
          onClick={() => goto(n + 1)}
        >
          <ChevronDown />
        </button>
        <button onClick={() => scale(Math.max(0.4, zoom - 0.1))}>
          <Minus />
        </button>
        {Math.round(zoom * 100)}%
        <button onClick={() => scale(Math.min(2, zoom + 0.1))}>
          <Plus />
        </button>
        <button onClick={() => play(!live)}>{live ? "Stop" : <Play />}</button>
        <button
          className="mobileStyle"
          onClick={() => {
            show("Style");
            expand(true);
          }}
        >
          <Settings2 />
        </button>
      </div>
    </div>
  );
}

