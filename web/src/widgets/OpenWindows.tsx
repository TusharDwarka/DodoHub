import { useEffect, useRef, useState } from "preact/hooks";
import { t } from "../core/i18n";
import { Icon } from "../core/icons";
import { registerWidget, type WidgetProps } from "../core/registry";
import { editing, send, live as state } from "../core/store";
import { Empty } from "./core";
import "../styles/windows.css";

type Win = { id: string; app: string; name: string; title: string; min: boolean; active: boolean; on: number };
type Screen = { id: string; name: string; area: [number, number, number, number]; primary: boolean };
type Open = { list: Win[]; screens?: Screen[]; note?: string };

function AppIcon({ app }: { app: string }) {
	const [failed, setFailed] = useState(false);
	if (failed) return <Icon name="window" size={26} />;
	return (
		<img src={`/p/windows/window_icon?app=${encodeURIComponent(app)}`} width={32} height={32} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)} />
	);
}

const nameOf = (win: Win) => [win.name, win.title !== win.name && win.title, win.min && t("windows.minimized")].filter(Boolean).join(", ");

function OpenWindows({ w, data }: WidgetProps) {
	const open: Open | undefined = (data ?? state.value).windows_open;
	const [tapped, setTapped] = useState("");
	useEffect(() => setTapped(""), [open]);
	if (open?.note) return <Empty icon="window" title={t("windows.unavailable")} hint={open.note} />;
	if (!open?.list.length) return <Empty icon="window" title={t("windows.none")} hint={t("windows.none_hint")} />;
	return (
		<ul class="wins" aria-label={t("windows.open")}>
			{open.list.map((win) => {
				const active = tapped ? tapped === win.id && !win.active : win.active;
				return (
					<li key={win.id}>
						<button
							class={`win${active ? " active" : ""}${win.min ? " min" : ""}`}
							aria-label={nameOf(win)}
							aria-pressed={active}
							onClick={() => {
								if (editing.value) return;
								setTapped(win.id);
								void send(`/api/do/${w.id}`, { do: "windows.window_tap", id: win.id }).then((ok) => ok || setTapped(""));
							}}>
							<span class="win-icon">
								<AppIcon key={win.app} app={win.app} />
							</span>
							<span class="win-text">
								<span class="win-name">{win.name}</span>
								{win.title && win.title !== win.name && <span class="win-title">{win.title}</span>}
							</span>
						</button>
					</li>
				);
			})}
		</ul>
	);
}

const PLACES: [string, string, string][] = [
	["left", "snap-left", "windows.left"],
	["max", "fullscreen", "windows.fill"],
	["right", "snap-right", "windows.right"],
];

/** The monitors as they stand on the desk, each with its windows: drag a window to another screen, or tap it and then the screen. */
function Screens({ w, data }: WidgetProps) {
	const open: Open | undefined = (data ?? state.value).windows_open;
	const [held, setHeld] = useState("");
	const [moved, setMoved] = useState<Record<string, number>>({});
	const [over, setOver] = useState(-1);
	const drag = useRef<{ x: number; y: number; on: boolean } | null>(null);
	const dragged = useRef(false);
	useEffect(() => setMoved({}), [open]);
	if (open?.note) return <Empty icon="monitor" title={t("windows.unavailable")} hint={open.note} />;
	const screens = open?.screens ?? [];
	if (!open || !screens.length) return <Empty icon="monitor" title={t("windows.none")} hint={t("windows.none_hint")} />;
	const chosen = open.list.find((win) => win.id === held);
	const left = Math.min(...screens.map((s) => s.area[0])),
		top = Math.min(...screens.map((s) => s.area[1]));
	const wide = Math.max(...screens.map((s) => s.area[0] + s.area[2])) - left,
		high = Math.max(...screens.map((s) => s.area[1] + s.area[3])) - top;
	const ask = (action: string, win: Win, more = {}) => !editing.value && send(`/api/do/${w.id}`, { do: `windows.${action}`, id: win.id, ...more });
	const move = (win: Win, to: number, place = "") => {
		if (editing.value || (!place && (moved[win.id] ?? win.on) === to)) return;
		setMoved((m) => ({ ...m, [win.id]: to }));
		void Promise.resolve(ask("window_send", win, { monitor: screens[to].id, place })).then((ok) => ok || setMoved(({ [win.id]: _, ...rest }) => rest));
	};
	const under = (e: PointerEvent) => Number(document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-screen]")?.dataset.screen ?? -1);
	const chip = (win: Win) => (
		<button
			key={win.id}
			type="button"
			class={`scr-win${win.id === held ? " held" : ""}${win.min ? " min" : ""}${win.active ? " active" : ""}`}
			aria-label={nameOf(win)}
			aria-pressed={win.id === held}
			title={win.title || win.name}
			onPointerDown={(e) => {
				if (editing.value) return;
				drag.current = { x: e.clientX, y: e.clientY, on: false };
				dragged.current = false;
				e.currentTarget.setPointerCapture(e.pointerId);
			}}
			onPointerMove={(e) => {
				const d = drag.current;
				if (!d) return;
				const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
				if (!d.on && Math.hypot(dx, dy) < 8) return;
				if (!d.on) setHeld(win.id);
				d.on = dragged.current = true;
				Object.assign(e.currentTarget.style, { transform: `translate(${dx}px, ${dy}px) scale(1.12)`, pointerEvents: "none", zIndex: "2" });
				setOver(under(e));
			}}
			onPointerUp={(e) => {
				const d = drag.current;
				const to = d?.on ? under(e) : -1;
				drag.current = null;
				e.currentTarget.removeAttribute("style");
				setOver(-1);
				if (to >= 0) move(win, to);
			}}
			onPointerCancel={(e) => {
				drag.current = null;
				e.currentTarget.removeAttribute("style");
				setOver(-1);
			}}
			onClick={(e) => {
				e.stopPropagation();
				// The click that ends a drag is not a tap.
				if (!dragged.current && !editing.value) setHeld(held === win.id ? "" : win.id);
			}}>
			<AppIcon key={win.app} app={win.app} />
		</button>
	);
	return (
		<div class="scrs" data-noswipe>
			<div class="scr-room">
				<div class="scr-map" style={{ "--ratio": wide / high }}>
					{screens.map((s, n) => (
						<div
							key={s.id}
							data-screen={n}
							class={`scr${over === n ? " over" : ""}${chosen ? " wait" : ""}`}
							style={{
								left: `${((s.area[0] - left) / wide) * 100}%`,
								top: `${((s.area[1] - top) / high) * 100}%`,
								width: `${(s.area[2] / wide) * 100}%`,
								height: `${(s.area[3] / high) * 100}%`,
							}}>
							<button
								type="button"
								class="scr-face"
								disabled={!chosen}
								aria-label={chosen ? t("windows.move_to", { app: chosen.name, screen: `${n + 1}. ${s.name}` }) : `${n + 1}. ${s.name}`}
								onClick={() => chosen && move(chosen, n)}
							/>
							<span class="scr-name">
								<b>{n + 1}</b> {s.name}
							</span>
							<span class="scr-wins">{open.list.filter((win) => (moved[win.id] ?? win.on) === n).map(chip)}</span>
						</div>
					))}
				</div>
			</div>
			<div class="scr-foot">
				<span class="scr-said" data-fit="0.8">
					{chosen ? chosen.title || chosen.name : t(screens.length > 1 ? "windows.screens_hint" : "windows.one_screen")}
				</span>
				{chosen && (
					<span class="scr-acts">
						<button type="button" aria-label={t("windows.front")} title={t("windows.front")} onClick={() => ask("window_tap", chosen)}>
							<Icon name="eye" size={20} />
						</button>
						{PLACES.map(([place, icon, label]) => (
							<button key={place} type="button" aria-label={t(label)} title={t(label)} onClick={() => move(chosen, moved[chosen.id] ?? chosen.on, place)}>
								<Icon name={icon} size={20} />
							</button>
						))}
					</span>
				)}
			</div>
		</div>
	);
}

registerWidget("windows.open_windows", OpenWindows);
registerWidget("windows.screens", Screens);
