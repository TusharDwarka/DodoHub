export type Palette = { ground: string; tile: string; text: string };
export type Look = {
	dashhub_theme: 1;
	id: string;
	name: string;
	author?: string;
	accent: string;
	editor?: string;
	dark?: Palette;
	light?: Palette;
	font?: string;
	fontFile?: string;
	fontName?: string;
	radius?: number;
	blur?: number;
	opacity?: number;
	gloss?: number;
	scene?: string;
	css?: string;
	// Made for the light: putting it on turns the light theme on too.
	mode?: "light";
	share?: { slug: string; revision: number };
};
export type Theme = {
	accent: string;
	mode?: "light" | "hours" | "sun" | "system";
	from?: string;
	to?: string;
	image?: string;
	dim?: number;
	look?: Look;
	previous?: { look?: Look; accent: string; css?: string };
	auto?: "photo" | "music";
	css?: string;
	cssOff?: boolean;
};
export type Sky = { rise?: number; set?: number };

const minutes = (hhmm: string | undefined, fallback: number) => {
	const m = /^(\d\d):(\d\d)$/.exec(hhmm ?? "");
	return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
};

// Whether the light theme shows at this moment. "sun" falls back to the hours when the weather gives no sunrise.
export function lightAt(theme: Theme | undefined, date: Date, sky?: Sky, system = false) {
	if (!theme?.mode) return false;
	if (theme.mode === "light") return true;
	if (theme.mode === "system") return system;
	if (theme.mode === "sun" && sky?.rise && sky.set) {
		const at = date.getTime() / 1000;
		return at >= sky.rise && at < sky.set;
	}
	const from = minutes(theme.from, 9 * 60),
		to = minutes(theme.to, 18 * 60),
		at = date.getHours() * 60 + date.getMinutes();
	return from <= to ? at >= from && at < to : at >= from || at < to;
}

// The colours a theme without a palette of its own shows.
export const BASE: Record<"dark" | "light", Palette> = {
	dark: { ground: "#0a0607", tile: "#1a1314", text: "#d8d0cd" },
	light: { ground: "#dcd5d1", tile: "#ebe6e3", text: "#26211f" },
};

export const LOOK_VERSION = 1;
export const CLEAREST = 0.12;
export const LOOK_BYTES = 64 * 1024;
export const FONT_FILE = /^[0-9a-f]{24}\.(?:woff2|woff|ttf|otf)$/;
export const FONTS: Record<string, string> = {
	sans: "",
	rounded: `ui-rounded, "SF Pro Rounded", Nunito, "Varela Round", Quicksand, "Segoe UI Variable Display", system-ui, sans-serif`,
	serif: `"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, ui-serif, serif`,
	mono: `ui-monospace, "Cascadia Code", "JetBrains Mono", "SF Mono", Menlo, Consolas, monospace`,
	condensed: `Bahnschrift, "Roboto Condensed", "Arial Narrow", sans-serif-condensed, system-ui, sans-serif`,
};
const DEFAULT_FONT = `"Google Sans", "Segoe UI Variable Text", "Segoe UI", Roboto, system-ui, sans-serif`;
const listed = (look?: Look) => (!look?.font ? "" : Object.hasOwn(FONTS, look.font) ? FONTS[look.font] : `"${look.font}", ${DEFAULT_FONT}`);
const faceName = (file: string) => `dashhub-${file.slice(0, 12)}`;
export const fontOf = (look?: Look) => (look?.fontFile ? `"${faceName(look.fontFile)}", ${listed(look) || DEFAULT_FONT}` : listed(look));
// The font file a theme brings, served with the photos. A screen only downloads it when the theme uses it.
export const fontFace = (look?: Look) =>
	look?.fontFile ? `@font-face{font-family:"${faceName(look.fontFile)}";src:url("/photos/${look.fontFile}");font-display:swap}` : "";

function color(v: unknown) {
	if (typeof v !== "string") return undefined;
	const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim());
	if (!m) return undefined;
	const h = m[1].toLowerCase();
	return "#" + (h.length === 3 ? [...h].map((c) => c + c).join("") : h);
}

// A colour of a shared widget or profile lands in a tile's style, where url() would call another site: such a value is no colour.
export const plainColor = (color: unknown) => (typeof color === "string" && !/["'\\]|url\s*\(/i.test(color) ? color : undefined);

const number = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined);

export const slug = (text: string) =>
	text
		.normalize("NFKD")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 40) || "theme";

function palette(v: any): Palette | undefined | null {
	if (v === undefined) return undefined;
	const p = { ground: color(v?.ground), tile: color(v?.tile), text: color(v?.text) };
	return p.ground && p.tile && p.text ? (p as Palette) : null;
}


export function readLook(raw: unknown): Look | string {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "settings.theme_error_not_theme";
	const v = raw as any;
	if (typeof v.dashhub_theme !== "number") return "settings.theme_error_not_theme";
	if (v.dashhub_theme > LOOK_VERSION) return "settings.theme_error_newer";
	const name = typeof v.name === "string" ? v.name.trim().slice(0, 40) : "";
	const accent = color(v.accent);
	if (!name) return "settings.theme_error_name";
	if (!accent) return "settings.theme_error_color";
	const dark = palette(v.dark),
		light = palette(v.light);
	if (dark === null || light === null) return "settings.theme_error_color";
	const look: Look = { dashhub_theme: 1, id: typeof v.id === "string" && /^[a-z0-9-]{1,40}$/.test(v.id) ? v.id : slug(name), name, accent };
	if (typeof v.author === "string" && v.author.trim()) look.author = v.author.trim().slice(0, 40);
	const editor = color(v.editor);
	if (editor) look.editor = editor;
	if (dark) look.dark = dark;
	if (light) look.light = light;
	if (typeof v.font === "string" && (Object.hasOwn(FONTS, v.font) || /^[\p{L}\p{N} -]{1,40}$/u.test(v.font.trim()))) {
		if (v.font.trim() && v.font !== "sans") look.font = v.font.trim();
	}
	const radius = number(v.radius, 0, 28),
		blur = number(v.blur, 0, 24),
		opacity = number(v.opacity, CLEAREST, 1);
	if (typeof v.fontFile === "string" && FONT_FILE.test(v.fontFile)) {
		look.fontFile = v.fontFile;
		look.fontName = typeof v.fontName === "string" && v.fontName.trim() ? v.fontName.trim().slice(0, 40) : look.fontFile;
	}
	const gloss = number(v.gloss, 0, 1);
	if (gloss) look.gloss = Math.round(gloss * 100) / 100;
	if (typeof v.scene === "string" && Object.hasOwn(SCENES, v.scene)) look.scene = v.scene;
	if (radius !== undefined) look.radius = Math.round(radius);
	if (blur) look.blur = Math.round(blur);
	if (opacity !== undefined && opacity < 1) look.opacity = Math.round(opacity * 100) / 100;
	if (v.mode === "light") look.mode = "light";
	const css = typeof v.css === "string" ? themeCss(v.css) : "";
	if (css) look.css = css;
	return look;
}

export const asLook = (raw: unknown) => {
	const look = readLook(raw);
	return typeof look === "string" ? undefined : look;
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a: string, b: string, part: number) =>
	"#" +
	rgb(a)
		.map((v, i) => Math.round(v + (rgb(b)[i] - v) * part))
		.map((v) => v.toString(16).padStart(2, "0"))
		.join("");

const luminance = (hex: string) =>
	rgb(hex)
		.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
		.reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
export function contrast(a: string, b: string) {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

// What the glass sits over. Each scene is drawn from six colours: sky, horizon, light, then the far, middle and near ground.
// Kept as colours so a theme can be checked for contrast against everything that can end up behind its text.
type Scene = { glow: string; ground: string[]; dark: string[]; light: string[] };
const HILLS = "V1000H0Z";
export const SCENES: Record<string, Scene> = {
	// Sandbars and passes of the reef, seen from the air.
	lagoon: {
		glow: "cx='1240' cy='120' r='760'",
		ground: [`M0 380C320 300 520 460 860 400S1360 280 1600 360${HILLS}`, `M0 600C260 520 600 700 940 610S1420 520 1600 600${HILLS}`, `M0 820C340 740 660 900 980 820S1440 760 1600 830${HILLS}`],
		dark: ["#06263a", "#0d4a5c", "#1e6e6f", "#0f5f6c", "#0c4a5e", "#082f45"],
		light: ["#bfe9ee", "#d9f4f1", "#ffffff", "#9fe0e0", "#7fd0d6", "#5fb9c8"],
	},
	// Le Morne Brabant at the end of the day.
	lemorne: {
		glow: "cx='460' cy='600' r='700'",
		ground: ["M700 650C800 630 860 590 890 490L922 412C950 380 1010 388 1064 374 1132 358 1196 362 1244 380 1296 396 1314 440 1340 510 1356 556 1400 620 1500 650Z", `M0 646H1600${HILLS}`, `M0 820C300 780 520 870 860 832S1380 760 1600 806${HILLS}`],
		dark: ["#1d1838", "#6a3550", "#984f35", "#251a38", "#33264a", "#1c1730"],
		light: ["#cfd3f0", "#ffd9c2", "#fff1dc", "#a99cc4", "#c6c0e0", "#e8d4c6"],
	},
	// The seven coloured earths.
	chamarel: {
		glow: "cx='1180' cy='220' r='680'",
		ground: [`M0 520C200 460 380 500 560 540S920 440 1120 480 1440 560 1600 500${HILLS}`, `M0 690C240 610 460 750 720 680S1180 590 1600 710${HILLS}`, `M0 850C280 780 560 900 860 830S1340 790 1600 870${HILLS}`],
		dark: ["#2b1b2e", "#6b3340", "#954f34", "#7a3f32", "#5b2f42", "#3a2036"],
		light: ["#f6dcc6", "#fbe9d6", "#fff6e6", "#e9b897", "#dba089", "#c98f93"],
	},
	// Pieter Both and its balanced rock, over the cane fields.
	pieterboth: {
		glow: "cx='420' cy='240' r='720'",
		ground: [`M0 620L150 560 290 590 430 500 560 540 650 430C668 400 684 360 694 320 680 308 680 284 698 276 716 270 732 282 731 299 730 308 726 315 719 320 732 370 752 420 790 460L900 520 1010 470 1120 540 1290 490 1430 560 1600 530${HILLS}`, `M0 700C260 640 520 720 800 680S1340 640 1600 700${HILLS}`, `M0 850C300 810 620 880 900 840S1400 810 1600 860${HILLS}`],
		dark: ["#0c2433", "#2a5a55", "#51683b", "#1b3d40", "#275238", "#17361f"],
		light: ["#cfe6ee", "#eaf3dc", "#fffbe2", "#a9c4bd", "#b6d59a", "#93bf7c"],
	},
	// Fuji over the haze of the morning, with its snow.
	fuji: {
		glow: "cx='1130' cy='330' r='640'",
		ground: ["M80 770C360 700 520 560 640 400 680 346 706 318 728 312L764 322 800 308 838 322 872 312C896 320 920 350 960 404 1080 560 1240 700 1520 770Z", "M640 400C680 346 706 318 728 312L764 322 800 308 838 322 872 312C896 320 920 350 960 404L920 452 882 418 846 478 806 430 768 486 730 424 688 458Z", `M0 742C300 702 560 774 860 744S1360 702 1600 744${HILLS}`],
		dark: ["#16234a", "#4a4068", "#8a5069", "#25385f", "#4a6285", "#1a2947"],
		light: ["#cfe0f7", "#fbe3e6", "#fff4ee", "#a9bfe0", "#f1f6fd", "#c3d3ea"],
	},
	// Northern lights over a frozen coast.
	aurora: {
		glow: "cx='900' cy='300' r='720'",
		ground: ["M-20 520C200 300 420 480 640 300S1080 120 1300 240 1520 180 1640 100V300C1500 380 1400 330 1240 420S860 460 660 560 260 540-20 700Z", `M0 700L150 610 270 670 420 560 560 660 700 600 840 690 1010 570 1150 660 1300 590 1440 680 1600 610${HILLS}`, `M0 840C300 790 560 870 880 830S1360 790 1600 846${HILLS}`],
		dark: ["#08122b", "#123a4a", "#1f7562", "#1b5f5c", "#14253d", "#0a1628"],
		light: ["#cfe4f5", "#e3f3ec", "#d2f5df", "#b5e6d3", "#b9cbdd", "#9db4cb"],
	},
	// Dunes in the last hour of light.
	dunes: {
		glow: "cx='1200' cy='260' r='660'",
		ground: [`M0 560C220 470 420 470 640 540 760 578 860 520 1040 470S1420 500 1600 560${HILLS}`, `M0 720C260 560 480 600 700 700 780 736 900 760 1060 700S1440 600 1600 690${HILLS}`, `M0 900C320 760 560 760 900 880S1400 900 1600 830${HILLS}`],
		dark: ["#2a1a2c", "#743f35", "#90552f", "#6b3c33", "#54302f", "#3a2228"],
		light: ["#f9e3c4", "#fdf0dc", "#fffaf0", "#f0cd9c", "#e6b987", "#d8a478"],
	},
	// No place at all: light in the theme's own colours.
	aura: { glow: "", ground: [], dark: [], light: [] },
};

export function sceneColors(look: Look, mode: "dark" | "light", p: Palette) {
	if (!look.scene) return [p.ground];
	if (look.scene !== "aura") return SCENES[look.scene][mode];
	const a = look.accent,
		b = mix(a, mode === "dark" ? "#3a4bd0" : "#8fb4ff", 0.5);
	return [p.ground, mix(p.ground, a, 0.25), mix(p.ground, a, 0.6), mix(p.ground, b, 0.45), mix(p.ground, b, 0.6), mix(p.ground, a, 0.4)];
}

export function sceneImage(look: Look, mode: "dark" | "light", p: Palette) {
	if (!look.scene) return "";
	const c = sceneColors(look, mode, p);
	const { glow, ground } = SCENES[look.scene];
	const fade = (id: string, color: string) => `<radialGradient id='${id}'><stop stop-color='${color}'/><stop offset='1' stop-color='${color}' stop-opacity='0'/></radialGradient>`;
	const body = ground.length
		? `${fade("g", c[2])}<circle ${glow} fill='url(#g)'/>${ground.map((d, i) => `<path d='${d}' fill='${c[i + 3]}'/>`).join("")}`
		: `${fade("g", c[2])}${fade("h", c[3])}${fade("i", c[4])}<circle cx='240' cy='140' r='820' fill='url(#g)'/><circle cx='1420' cy='300' r='760' fill='url(#h)'/><circle cx='760' cy='1060' r='800' fill='url(#i)'/>`;
	const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 1000'><linearGradient id='s' x2='0' y2='1'><stop stop-color='${c[0]}'/><stop offset='.66' stop-color='${c[1]}'/></linearGradient><path d='M0 0H1600${HILLS}' fill='url(#s)'/>${body}</svg>`;
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// How much white the shine adds at its brightest corner, the part styles/glass.css draws over a tile.
export const SHEEN = 0.12;
export const isGlass = (look?: Look) => !!look && (!!look.scene || !!look.gloss);

// The lowest contrast the theme's text can meet: over its tiles as they look with the scene showing through, at every colour of it.
export function textContrast(look: Look, mode: "dark" | "light", p: Palette) {
	const over = sceneColors(look, mode, p).map((c) => mix(mix(c, p.tile, look.opacity ?? 1), "#ffffff", SHEEN * (look.gloss ?? 0)));
	return Math.min(...[p.tile, ...(look.scene ? [] : [p.ground]), ...over].map((on) => contrast(p.text, on)));
}

// Second lines stay closer to the text on glass, which already takes some of their contrast.
export const GLASS_SOFT = 0.08;

function tokens(p: Palette, glass = false) {
	return {
		"--ground": p.ground,
		"--shell": mix(p.ground, p.tile, 0.5),
		"--tile": p.tile,
		"--raise": mix(p.tile, p.text, 0.09),
		"--line": mix(p.tile, p.text, 0.2),
		"--hover": mix(p.tile, p.text, 0.15),
		"--well": mix(p.tile, p.text, 0.04),
		"--text": p.text,
		"--text-2": mix(p.text, p.tile, glass ? GLASS_SOFT : 0.28),
	};
}

const block = (selector: string, vars: Record<string, string | number>) =>
	`${selector}{${Object.entries(vars)
		.map(([k, v]) => `${k}:${v}`)
		.join(";")}}`;

// The editor wears a palette only when its text stays readable on it: a theme whose text has the colour of its tiles would hide the way back.
const readable = (p: Palette) => Math.min(contrast(p.text, p.tile), contrast(p.text, p.ground)) >= 3;

// The stylesheet a theme gives the screens, and the editor with its previews of them.
export function lookSheet(look: Look | undefined, editor = false) {
	if (!look) return "";
	const at = [":root", ".deck-tint"];
	const on = (p: Palette, mode = "") => (editor && !readable(p) ? at.slice(1) : at).map((s) => s + mode).join(",");
	const font = fontOf(look);
	const knobs: Record<string, string | number> = {
		...(font ? { "--t-font": font } : {}),
		...(look.radius !== undefined ? { "--t-r": `${look.radius}px`, "--t-round": +(look.radius / 14).toFixed(3) } : {}),
		...(look.opacity !== undefined ? { "--t-glass": look.opacity } : {}),
		...(look.blur ? { "--t-blur": `blur(${look.blur}px)${isGlass(look) ? " saturate(1.6)" : ""}` } : {}),
		...(look.gloss ? { "--t-gloss": look.gloss } : {}),
	};
	const scene = (mode: "dark" | "light") => (look.scene ? block(at.map((s) => (mode === "light" ? `${s}[data-light]` : s)).join(","), { "--t-scene": sceneImage(look, mode, look[mode] ?? BASE[mode]) }) : "");
	return [
		fontFace(look),
		Object.keys(knobs).length ? block(at.join(","), knobs) : "",
		look.dark ? block(on(look.dark), tokens(look.dark, isGlass(look))) : "",
		scene("dark"),
		look.light ? block(on(look.light, "[data-light]"), tokens(look.light, isGlass(look))) : "",
		scene("light"),
	].join("");
}

export const customSheet = (css: string | undefined) => (css ?? "").slice(0, LOOK_BYTES).replace(/@import[^;]*;?/gi, "");
// A shared theme's CSS reaches no other site: escapes, @import, http: and https: with or without slashes, then every scheme:/ and //
// address go, whatever function names it. data: stays. A tab becomes a space, since an address may hide one between its slashes.
// Taken out until nothing is left to take: what a removal joins (ht//tps:, @im@import;port) cannot form an address again.
const OUTSIDE = /\\|@import|https?:|ftp:|\b(?!data:)[a-z][\w+.-]*:\/+|\/\//gi;
export function themeCss(css: string) {
	let out = customSheet(css).replace(/\t/g, " ");
	for (let before = ""; before !== out; ) {
		before = out;
		out = out.replace(OUTSIDE, "");
	}
	return out.trim();
}

export function pickAccent(data: ArrayLike<number>) {
	const bins = Array.from({ length: 24 }, () => ({ weight: 0, r: 0, g: 0, b: 0 }));
	for (let i = 0; i + 3 < data.length; i += 4) {
		if (data[i + 3] < 128) continue;
		const r = data[i] / 255,
			g = data[i + 1] / 255,
			b = data[i + 2] / 255;
		const max = Math.max(r, g, b),
			min = Math.min(r, g, b),
			chroma = max - min;
		if (chroma < 0.16 || max < 0.18 || min > 0.92) continue;
		const hue = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
		const bin = bins[Math.floor(hue * 4) % 24];
		const weight = chroma * chroma;
		bin.weight += weight;
		bin.r += data[i] * weight;
		bin.g += data[i + 1] * weight;
		bin.b += data[i + 2] * weight;
	}
	const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
	if (best.weight * 25 < data.length / 4) return undefined;
	return "#" + [best.r, best.g, best.b].map((v) => Math.round(v / best.weight).toString(16).padStart(2, "0")).join("");
}
