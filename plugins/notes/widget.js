const { html, hooks, live: state = window.DashHub.state, editing, registerWidget, run, guess, Key, Icon, Empty, TextField, openSheet, t } = window.DashHub;

const keyOf = (name) => (name ?? "").trim().split(/\s+/).join(" ").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "") || "main";
const titleOf = (w, list) => list?.name || w.list || t("notes.notes");

function AddSheet({ w, close }) {
  const [text, setText] = hooks.useState("");
  const add = async () => {
    if (editing.value || !text.trim()) return;
    if (await run(w, "notes.add", { list: w.list ?? "", text: text.trim() })) setText("");
  };
  return html`
    <div class="sheet-body nt-sheet">
      <h2 class="sheet-title">${t("notes.add_to", { list: titleOf(w, state.value.notes?.lists?.[keyOf(w.list)]) })}</h2>
      <${TextField} class="nt-field" value=${text} onInput=${setText} label=${t("notes.item")} placeholder=${t("notes.what_to_add")}
        onKeyDown=${(e) => e.key === "Enter" && (e.preventDefault(), add())} />
      <div class="nt-actions">
        <${Key} class="nt-go" label=${t("notes.done")} onPress=${close}>${t("notes.done")}<//>
        <${Key} class="nt-go nt-primary" label=${t("notes.add")} onPress=${add}>${t("notes.add")}<//>
      </div>
    </div>`;
}

function NoteSheet({ w, open, close }) {
  const list = state.value.notes?.lists?.[keyOf(w.list)];
  const [text, setText] = hooks.useState(list?.note ?? "");
  // A tap beside the sheet closes it: what was written stays, only Cancel throws it away.
  const kept = hooks.useRef({ was: text });
  kept.current.text = text;
  const store = () => {
    const { was, text } = kept.current;
    if (editing.value || text === was) return true;
    kept.current.was = text;
    return run(w, "notes.set_note", { list: w.list ?? "", text }).then((ok) => ok || ((kept.current.was = was), false));
  };
  hooks.useEffect(() => () => void store(), [open]);
  const save = async () => (await store()) && close();
  const cancel = () => {
    kept.current.was = kept.current.text;
    close();
  };
  return html`
    <div class="sheet-body nt-sheet">
      <h2 class="sheet-title">${titleOf(w, list)}</h2>
      <${TextField} class="nt-field" multiline rows=${8} value=${text} onInput=${setText} label=${t("notes.note")} placeholder=${t("notes.write_here")} />
      <div class="nt-actions">
        <${Key} class="nt-go" label=${t("notes.cancel")} onPress=${cancel}>${t("notes.cancel")}<//>
        <${Key} class="nt-go nt-primary" label=${t("notes.save")} onPress=${save}>${t("notes.save")}<//>
      </div>
    </div>`;
}

function Note({ w, list }) {
  const edit = () => !editing.value && openSheet(NoteSheet, { w, key: Date.now() });
  if (!list?.note) {
    return html`
      <div class="nt nt-empty">
        <${Empty} icon="note" title=${t("notes.empty_note")} hint=${t("notes.write_hint")} />
        <${Key} class="nt-add" label=${t("notes.write_the_note")} onPress=${edit}><${Icon} name="plus" size=${22} /><//>
      </div>`;
  }
  return html`
    <${Key} class="nt-note" label=${t("notes.edit_the_note")} onPress=${edit}>
      <span class="nt-head"><${Icon} name="note" size=${18} /><span data-fit="0.8">${titleOf(w, list)}</span></span>
      <span class="nt-body">${list.note}</span>
    <//>`;
}

const WIDE = 1000, MOST = 15000;
// "M1 2 3 4M5 6h0", as the PC keeps it, and back to [[1, 2, 3, 4], [5, 6]].
const linesOf = (d) => (d ?? "").split("M").filter(Boolean).map((line) => line.replace("h0", "").split(" ").map(Number));
const pathOf = (lines) => lines.map((line) => `M${line.join(" ")}${line.length === 2 ? "h0" : ""}`).join("");

function DrawSheet({ w, open, close }) {
  const saved = state.value.notes_ink?.[keyOf(w.list)];
  const [lines, setLines] = hooks.useState(() => linesOf(saved?.d));
  const [high, setHigh] = hooks.useState(saved?.high);
  const svg = hooks.useRef(null), wet = hooks.useRef(null), pen = hooks.useRef(null), kept = hooks.useRef({});
  kept.current = { ...kept.current, lines, high, was: kept.current.was ?? pathOf(lines) };
  hooks.useLayoutEffect(() => {
    const box = svg.current.getBoundingClientRect();
    if (!high && box.width) setHigh(Math.max(100, Math.min(4 * WIDE, Math.round((box.height / box.width) * WIDE))));
  }, []);
  const store = () => {
    const { lines, high, was } = kept.current, now = pathOf(lines);
    if (editing.value || now === was) return true;
    kept.current.was = now;
    return run(w, "notes.set_ink", { list: w.list ?? "", ink: lines.length ? JSON.stringify({ high, lines }) : "" }).then((ok) => ok || ((kept.current.was = was), false));
  };
  hooks.useEffect(() => () => void store(), [open]);
  const at = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse());
    return [Math.round(Math.max(0, Math.min(WIDE, p.x))), Math.round(Math.max(0, Math.min(high, p.y)))];
  };
  const room = lines.reduce((n, line) => n + line.length, 0) < MOST;
  const lift = () => {
    const line = pen.current?.line;
    pen.current = null;
    wet.current.setAttribute("d", "");
    if (line) setLines((all) => [...all, line]);
  };
  return html`
    <div class="sheet-body nt-sheet nt-draw">
      <h2 class="sheet-title">${titleOf(w, state.value.notes?.lists?.[keyOf(w.list)])}</h2>
      <svg ref=${svg} class=${`nt-pad nt-paper p-${w.paper || "white"}`} viewBox=${`0 0 ${WIDE} ${high || WIDE}`} role="img" aria-label=${t("notes.drawing")} data-noswipe
        onPointerDown=${(e) => {
          if (pen.current || editing.value || !room || !high) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          pen.current = { id: e.pointerId, line: at(e) };
          wet.current.setAttribute("d", pathOf([pen.current.line]));
        }}
        onPointerMove=${(e) => {
          const p = pen.current;
          if (p?.id !== e.pointerId) return;
          for (const one of e.getCoalescedEvents?.() ?? [e]) {
            const [x, y] = at(one), n = p.line.length;
            if (n < MOST / 10 && Math.hypot(x - p.line[n - 2], y - p.line[n - 1]) > 3) p.line.push(x, y);
          }
          wet.current.setAttribute("d", pathOf([p.line]));
        }}
        onPointerUp=${(e) => pen.current?.id === e.pointerId && lift()}
        onPointerCancel=${(e) => pen.current?.id === e.pointerId && lift()}>
        <path d=${pathOf(lines)} />
        <path ref=${wet} />
      </svg>
      <div class="nt-actions">
        <${Key} class="nt-go nt-tool" label=${t("notes.undo")} onPress=${() => setLines((all) => all.slice(0, -1))}><${Icon} name="undo" size=${22} /><//>
        <${Key} class="nt-go nt-tool" label=${t("notes.clear_drawing")} onPress=${() => setLines([])}><${Icon} name="trash" size=${22} /><//>
        <${Key} class="nt-go nt-primary" label=${t("notes.done")} onPress=${async () => (await store()) && close()}>${t("notes.done")}<//>
      </div>
    </div>`;
}

function Drawing({ w }) {
  const ink = state.value.notes_ink?.[keyOf(w.list)];
  const draw = () => !editing.value && openSheet(DrawSheet, { w, key: Date.now() });
  if (!ink) {
    return html`
      <div class="nt nt-empty">
        <${Empty} icon="edit" title=${w.list || t("notes.empty_drawing")} hint=${t("notes.draw_hint")} />
        <${Key} class="nt-add" label=${t("notes.draw")} onPress=${draw}><${Icon} name="edit" size=${22} /><//>
      </div>`;
  }
  return html`
    <${Key} class="nt-note nt-drawn" label=${t("notes.draw")} onPress=${draw}>
      <svg viewBox=${`0 0 ${WIDE} ${ink.high}`} aria-hidden="true"><path d=${ink.d} /></svg>
    <//>`;
}

function Checklist({ w, list }) {
  const key = keyOf(w.list);
  const items = list?.items ?? [];
  const done = items.some((i) => i.done);
  const adder = html`
    <${Key} class="nt-add" label=${t("notes.add_an_item")} onPress=${() => !editing.value && openSheet(AddSheet, { w })}>
      <${Icon} name="plus" size=${22} />
    <//>`;
  if (!items.length) {
    return html`<div class="nt nt-empty"><${Empty} icon="list" title=${w.list || t("notes.empty_list")} hint=${t("notes.add_hint")} />${adder}</div>`;
  }
  const toggle = (i, at) => {
    if (editing.value) return;
    guess(["notes", "lists", key, "items", at, "done"], !i.done, run(w, "notes.toggle", { list: w.list ?? "", item: i.id }));
  };
  return html`
    <div class="nt">
      <span class="nt-head">
        <${Icon} name="list" size=${18} /><span data-fit="0.8">${titleOf(w, list)}</span>
        ${list.left > 0 && html`<b class="nt-left">${list.left}</b>`}
        ${done && html`
          <${Key} class="nt-clear" label=${t("notes.clear_done_items")} onPress=${() => !editing.value && run(w, "notes.clear_done", { list: w.list ?? "" })}>
            <${Icon} name="trash" size=${18} />
          <//>`}
      </span>
      <ul class="nt-list" data-noswipe>
        ${items.map((i, at) => html`
          <li key=${i.id}>
            <${Key} class=${`nt-item${i.done ? " nt-done" : ""}`} label=${t(i.done ? "notes.item_done" : "notes.item_open", { text: i.text })} onPress=${() => toggle(i, at)}>
              <span class="nt-tick">${i.done && html`<${Icon} name="check" size=${16} />`}</span>
              <span class="nt-text">${i.text}</span>
            <//>
          </li>`)}
      </ul>
      ${adder}
    </div>`;
}

function Notes({ w }) {
  const s = state.value.notes;
  if (!s) return html`<${Empty} icon="note" title=${t("notes.notes")} hint=${t("notes.turn_it_on")} />`;
  const list = s.lists?.[keyOf(w.list)];
  const Shown = w.show === "note" ? Note : w.show === "draw" ? Drawing : Checklist;
  return html`<div class=${`nt-paper p-${w.paper || "none"}${w.hand ? " nt-hand" : ""}`}><${Shown} w=${w} list=${list} /></div>`;
}

registerWidget("notes.list", Notes);
