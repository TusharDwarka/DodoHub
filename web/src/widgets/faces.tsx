import { useRef } from "preact/hooks";
import "../styles/faces.css";
import { t } from "../core/i18n";
import { registerWidget, type WidgetProps } from "../core/registry";
import { elapsed, PERIODS, wallTime } from "./clocks";
import { useNow } from "./useNow";

/** A split-flap card. The old number stays on the lower half until the leaf has fallen over it. */
export function Flip({ value, tag }: { value: string; tag?: string }) {
	const seen = useRef({ from: value, to: value });
	if (seen.current.to !== value) seen.current = { from: seen.current.to, to: value };
	const { from, to } = seen.current;
	const half = (side: "top" | "low", text: string, leaf = "") => (
		<span class={`flip-half ${side}${leaf}`}>
			<b>{text}</b>
		</span>
	);
	return (
		<span class="flip">
			{half("top", to)}
			{half("low", from)}
			{from !== to && (
				<span key={to} class="flip-leaf">
					{half("top", from, " fall")}
					{half("low", to, " land")}
				</span>
			)}
			{tag && <small class="flip-tag">{tag}</small>}
		</span>
	);
}

/** One dot an hour, a day or a week: how much of the day, week, month or year is gone. */
function Progress({ w }: WidgetProps) {
	const now = useNow(false);
	const period = PERIODS.includes(w.period) ? w.period : "day";
	const { done, total, cols } = elapsed(period, wallTime(now).minutes);
	const pct = Math.floor(done * 100);
	const at = Math.min(total - 1, Math.floor(done * total));
	const dots = (from: number, to: number) =>
		Array.from({ length: Math.max(0, to - from) }, (_, i) => `M${((from + i) % cols) + 0.5} ${Math.floor((from + i) / cols) + 0.5}h0`).join("");
	return (
		<div class={`progress p-${w.design === "bar" ? "bar" : "dots"}`} role="img" aria-label={`${w.label || t(`hub.progress_${period}`)} ${pct} %`}>
			<span class="progress-head" aria-hidden="true">
				<b>{w.label || t(`hub.progress_${period}`)}</b>
				<span>{pct} %</span>
			</span>
			{w.design === "bar" ? (
				<span class="progress-bar">
					<i style={{ transform: `scaleX(${done})` }} />
				</span>
			) : (
				<svg viewBox={`0 0 ${cols} ${Math.ceil(total / cols)}`} aria-hidden="true">
					<path class="rest" d={dots(at + 1, total)} />
					<path class="gone" d={dots(0, at)} />
					<path class="now" d={dots(at, at + 1)} />
				</svg>
			)}
		</div>
	);
}

registerWidget("progress", Progress);

/** Shown until someone adds their own picture. */
export function Car() {
	return (
		<svg class="cut-car" viewBox="0 0 240 76" aria-hidden="true">
			<path d="M8 53c-3-8 1-14 10-17 13-4 26-6 39-8 14-11 32-19 55-19 21 0 38 7 53 18 17 1 36 3 49 7l10-9c3-2 10-2 12 0-1 4-5 8-9 11 4 5 6 11 5 18l-6 6h-11a22 22 0 0 0-43 0H78a22 22 0 0 0-43 0H16z" />
			<path class="glass" d="M72 28c11-8 24-13 38-14l3 15-38 1zM119 14c15 0 28 5 39 14l-35 1z" />
			<path class="line" d="M20 42c34-6 66-8 98-8s62 1 96 5" />
			<g class="wheel">
				<circle cx="56.500" cy="58" r="16" />
				<circle cx="193" cy="58" r="16" />
			</g>
			<g class="rim">
				<circle cx="56.500" cy="58" r="9.500" />
				<circle cx="193" cy="58" r="9.500" />
			</g>
		</svg>
	);
}
