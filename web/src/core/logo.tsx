import { useMemo } from "preact/hooks";
import "../styles/logo.css";

// The dodo: body, beak, eye. The same paths draw docs/media/logo.svg and the app icons.
const PARTS = [
	{ id: "body", d: "M136,58 C178,58 206,86 204,126 C202,158 184,172 184,198 C184,228 222,244 222,300 L222,420 L58,420 L58,300 C58,246 86,218 86,178 C86,160 74,148 74,122 C74,86 98,58 136,58 Z", from: "#fdf6e9", to: "#e3d3b8" },
	{ id: "beak", d: "M178,92 C214,76 276,88 280,142 C281,166 272,184 258,193 C257,174 247,164 229,161 C209,158 192,164 178,158 C190,138 190,112 178,92 Z", from: "#ffb84d", to: "#ee5f3d" },
	{ id: "eye", d: "M148,106 A12,12 0 1 1 148,130 A12,12 0 1 1 148,106 Z", from: "#0f4250", to: "#082c38" },
];
let count = 0;

export function Logo({ size = 28, intro, busy, class: extra }: { size?: number; intro?: boolean; busy?: boolean; class?: string }) {
	const id = useMemo(() => `lg${++count}`, []);
	const classes = ["logo", intro && "intro", busy && "busy", extra].filter(Boolean).join(" ");
	return (
		<svg class={classes} width={size} height={size} viewBox="0 0 320 320" aria-hidden="true">
			<defs>
				<linearGradient id={`${id}b`} x1="0" y1="0" x2="0.3" y2="1">
					<stop offset="0" stop-color="#1fb5ae" />
					<stop offset="1" stop-color="#0b5468" />
				</linearGradient>
				{PARTS.map((p) => (
					<linearGradient key={p.id} id={`${id}${p.id}`} x1="0" y1="0" x2="0.12" y2="1">
						<stop offset="0" stop-color={p.from} />
						<stop offset="1" stop-color={p.to} />
					</linearGradient>
				))}
				<linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="#fff" stop-opacity=".34" />
					<stop offset="1" stop-color="#fff" stop-opacity="0" />
				</linearGradient>
				<linearGradient id={`${id}e`} x1="0" y1="0" x2="0.6" y2="1">
					<stop offset="0" stop-color="#fff" stop-opacity=".75" />
					<stop offset="0.45" stop-color="#fff" stop-opacity=".08" />
					<stop offset="1" stop-color="#fff" stop-opacity=".3" />
				</linearGradient>
				<linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stop-color="#fff" stop-opacity="0" />
					<stop offset="0.5" stop-color="#fff" stop-opacity=".16" />
					<stop offset="1" stop-color="#fff" stop-opacity="0" />
				</linearGradient>
				<clipPath id={`${id}p`}>
					<rect x="8" y="8" width="304" height="304" rx="65" />
				</clipPath>
			</defs>
			<g class="lg-plate">
				<rect x="8" y="8" width="304" height="304" rx="65" fill={`url(#${id}b)`} />
				<path d="M0,0 H320 V96 C240,140 110,120 0,170 Z" fill={`url(#${id}s)`} clip-path={`url(#${id}p)`} />
				<rect x="10" y="10" width="300" height="300" rx="63" fill="none" stroke={`url(#${id}e)`} stroke-width="4" />
			</g>
			<g class="lg-keys" clip-path={`url(#${id}p)`}>
				{PARTS.map((p, i) => (
					<path key={p.id} class="lg-key" d={p.d} fill={`url(#${id}${p.id})`} style={{ "--i": i, "--dx": "0px", "--dy": i ? "0px" : "60px" }} />
				))}
			</g>
			{intro && (
				<g clip-path={`url(#${id}p)`}>
					<rect class="lg-sheen" x="-200" y="-40" width="160" height="400" fill={`url(#${id}g)`} />
				</g>
			)}
		</svg>
	);
}

export function Boot({ text }: { text: string }) {
	return (
		<div class="boot" role="status">
			<Logo size={112} intro busy />
			<p class="boot-text">{text}</p>
		</div>
	);
}
