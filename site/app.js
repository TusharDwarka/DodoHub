const $ = (s, at = document) => at.querySelector(s);
const $$ = (s, at = document) => [...at.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/* ---- Looks. The colours and drawings are the app's own (server/dashhub/themes.json and web/src/core/theme.ts).
   A scene is six colours: sky, horizon, light, then the far, middle and near ground. */

const LAND = "V1000H0Z";
const LAGOON = [`M0 380C320 300 520 460 860 400S1360 280 1600 360${LAND}`, `M0 600C260 520 600 700 940 610S1420 520 1600 600${LAND}`, `M0 820C340 740 660 900 980 820S1440 760 1600 830${LAND}`];
const LOOKS = [
	{
		name: "Lagoon", accent: "#12a5a5", glow: [1240, 120, 760], ground: LAGOON,
		dark: { ground: "#051a28", tile: "#0b2433", text: "#eef8f9", scene: ["#06263a", "#0d4a5c", "#1e6e6f", "#0f5f6c", "#0c4a5e", "#082f45"] },
		light: { ground: "#d9f1f1", tile: "#ffffff", text: "#0b2530", scene: ["#bfe9ee", "#d9f4f1", "#ffffff", "#9fe0e0", "#7fd0d6", "#5fb9c8"] },
	},
	{
		name: "Northern Lights", accent: "#2fa37c", glow: [900, 300, 720], sit: 0.365,
		ground: ["M-20 520C200 300 420 480 640 300S1080 120 1300 240 1520 180 1640 100V300C1500 380 1400 330 1240 420S860 460 660 560 260 540-20 700Z", `M0 700L150 610 270 670 420 560 560 660 700 600 840 690 1010 570 1150 660 1300 590 1440 680 1600 610${LAND}`, `M0 840C300 790 560 870 880 830S1360 790 1600 846${LAND}`],
		dark: { ground: "#071024", tile: "#0c1a30", text: "#eefaf5", scene: ["#08122b", "#123a4a", "#1f7562", "#1b5f5c", "#14253d", "#0a1628"] },
		light: { ground: "#dcecf2", tile: "#ffffff", text: "#0e2230", scene: ["#cfe4f5", "#e3f3ec", "#d2f5df", "#b5e6d3", "#b9cbdd", "#9db4cb"] },
	},
	{
		name: "Fuji", accent: "#d6486b", glow: [1130, 330, 640], sit: 0.29, back: true,
		ground: ["M80 770C360 700 520 560 640 400 680 346 706 318 728 312L764 322 800 308 838 322 872 312C896 320 920 350 960 404 1080 560 1240 700 1520 770Z", "M640 400C680 346 706 318 728 312L764 322 800 308 838 322 872 312C896 320 920 350 960 404L920 452 882 418 846 478 806 430 768 486 730 424 688 458Z", `M0 742C300 702 560 774 860 744S1360 702 1600 744${LAND}`],
		dark: { ground: "#0e1730", tile: "#141d38", text: "#f3f6fc", scene: ["#16234a", "#4a4068", "#8a5069", "#25385f", "#4a6285", "#1a2947"] },
		light: { ground: "#dfe8f6", tile: "#ffffff", text: "#141d2e", scene: ["#cfe0f7", "#fbe3e6", "#fff4ee", "#a9bfe0", "#f1f6fd", "#c3d3ea"] },
	},
	{
		name: "Dunes", accent: "#c4702c", glow: [1200, 260, 660],
		ground: [`M0 560C220 470 420 470 640 540 760 578 860 520 1040 470S1420 500 1600 560${LAND}`, `M0 720C260 560 480 600 700 700 780 736 900 760 1060 700S1440 600 1600 690${LAND}`, `M0 900C320 760 560 760 900 880S1400 900 1600 830${LAND}`],
		sit: 0.31,
		dark: { ground: "#241519", tile: "#2a1a18", text: "#fdf3e8", scene: ["#2a1a2c", "#743f35", "#90552f", "#6b3c33", "#54302f", "#3a2228"] },
		light: { ground: "#f7e6cf", tile: "#ffffff", text: "#2b1c12", scene: ["#f9e3c4", "#fdf0dc", "#fffaf0", "#f0cd9c", "#e6b987", "#d8a478"] },
	},
	{
		name: "Le Morne", accent: "#d9663f", glow: [460, 600, 700], sit: 0.33,
		ground: ["M700 650C800 630 860 590 890 490L922 412C950 380 1010 388 1064 374 1132 358 1196 362 1244 380 1296 396 1314 440 1340 510 1356 556 1400 620 1500 650Z", `M0 646H1600${LAND}`, `M0 820C300 780 520 870 860 832S1380 760 1600 806${LAND}`],
		dark: { ground: "#161227", tile: "#1d1730", text: "#f8eff0", scene: ["#1d1838", "#6a3550", "#984f35", "#251a38", "#33264a", "#1c1730"] },
		light: { ground: "#f3e2dc", tile: "#ffffff", text: "#2a1d33", scene: ["#cfd3f0", "#ffd9c2", "#fff1dc", "#a99cc4", "#c6c0e0", "#e8d4c6"] },
	},
	{ name: "Glass", accent: "#8273ea", glow: [240, 140, 820], ground: LAGOON, dark: { ground: "#0c0b13", tile: "#1a1827", text: "#e7e4f3" }, light: { ground: "#dcd9e8", tile: "#f5f3fb", text: "#201c33" } },
	{ name: "Noir", accent: "#8b8b90", glow: [240, 140, 820], ground: LAGOON, dark: { ground: "#000000", tile: "#000000", text: "#f5f5f7" }, light: { ground: "#ffffff", tile: "#ffffff", text: "#0c0c0d" } },
	{ name: "Desk", accent: "#d23b3b", glow: [240, 140, 820], ground: LAGOON, light1st: true, dark: { ground: "#121314", tile: "#121314", text: "#f1f1ee" }, light: { ground: "#fbfbf9", tile: "#fbfbf9", text: "#17181a" } },
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, part) => "#" + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * part).toString(16).padStart(2, "0")).join("");

// A look without a scene gets quiet hills in its own colours.
function colours(look, mode) {
	const p = look[mode];
	if (p.scene) return p.scene;
	const tint = look.name === "Glass" ? look.accent : p.text;
	return [0, 0.06, 0.16, 0.09, 0.13, 0.06].map((part) => mix(p.ground, tint, look.name === "Glass" ? part * 2.2 : part));
}

function picture(look, c) {
	const [x, y, r] = look.glow;
	const paths = look.ground.map((d, i) => `<path d='${d}' fill='${c[i + 3]}'/>`).join("");
	const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 1000'><linearGradient id='s' x2='0' y2='1'><stop stop-color='${c[0]}'/><stop offset='.66' stop-color='${c[1]}'/></linearGradient><radialGradient id='g'><stop stop-color='${c[2]}'/><stop offset='1' stop-color='${c[2]}' stop-opacity='0'/></radialGradient><path d='M0 0H1600${LAND}' fill='url(#s)'/><circle cx='${x}' cy='${y}' r='${r}' fill='url(#g)'/>${paths}</svg>`;
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

let look = LOOKS[0];
let mode = "dark";
const root = document.documentElement;

function wear() {
	const p = look[mode];
	const c = colours(look, mode);
	const vars = { "--ground": p.ground, "--tile": p.tile, "--text": p.text, "--accent": look.accent, "--scene": picture(look, c), "--sit": look.sit ?? 0.405, "--gx": `${look.glow[0] / 16}%`, "--gy": `${look.glow[1] / 10}%` };
	c.forEach((colour, i) => (vars[`--c${i}`] = colour));
	for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
	root.dataset.mode = mode;
	root.toggleAttribute("data-back", !!look.back);
	$$(".layer path").forEach((path, i) => path.setAttribute("d", look.ground[i]));
	$('meta[name="theme-color"]').content = c[0];
	$$("[data-swatches] button").forEach((b, i) => b.setAttribute("aria-pressed", LOOKS[i] === look));
	const other = $("[data-shade]");
	other.textContent = mode === "dark" ? "Light version" : "Dark version";
}

// The new look spreads from where it was picked.
function change(from, next, nextMode) {
	const go = () => {
		look = next;
		mode = nextMode;
		wear();
	};
	if (!document.startViewTransition || calm.matches) return go();
	const box = from.getBoundingClientRect();
	root.style.setProperty("--x", `${box.left + box.width / 2}px`);
	root.style.setProperty("--y", `${box.top + box.height / 2}px`);
	// A quicker second choice skips this one's animation, which is fine: its colours are applied all the same.
	document.startViewTransition(go).ready.catch(() => {});
}

for (const each of LOOKS) {
	const b = document.createElement("button");
	const c = colours(each, each.light1st ? "light" : "dark");
	b.type = "button";
	b.innerHTML = `<i></i><span>${each.name}</span>`;
	b.firstChild.style.backgroundImage = picture(each, c);
	b.onclick = () => change(b, each, each.light1st ? "light" : look.light1st ? "dark" : mode);
	$("[data-swatches]").append(b);
}
$("[data-shade]").onclick = (e) => change(e.currentTarget, look, mode === "dark" ? "light" : "dark");
$("[data-next-look]").onclick = (e) => {
	const next = LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length];
	change(e.currentTarget, next, next.light1st ? "light" : look.light1st ? "dark" : mode);
};
wear();

/* ---- Time. One timer for every clock on the page. */

const two = (n) => String(n).padStart(2, "0");
const half = (kind, text) => Object.assign(document.createElement("span"), { className: `half ${kind}`, innerHTML: `<b>${text}</b>` });

function card(text) {
	const el = Object.assign(document.createElement("span"), { className: "flip" });
	el.append(half("top", text), half("low", text));
	el.dataset.now = text;
	return el;
}

// The old top half falls, then the new bottom half lands.
function flip(el, text) {
	const old = el.dataset.now;
	if (old === text) return;
	el.dataset.now = text;
	if (calm.matches || !el.offsetParent) return el.replaceChildren(half("top", text), half("low", text));
	const land = half("low land", text);
	el.replaceChildren(half("top", text), half("low", old), half("top fall", old), land);
	land.onanimationend = () => el.replaceChildren(half("top", text), half("low", text));
}

const faces = $$("[data-flips]");
const [hand, minute, second] = ["h", "m", "s"].map((k) => $(`.hand.${k}`));
let today = "";

function tick() {
	const now = new Date();
	const [h, m, s] = [now.getHours(), now.getMinutes(), now.getSeconds()];
	for (const face of faces) {
		const parts = [two(h), two(m), ...(face.dataset.flips === "seconds" ? [two(s)] : [])];
		if (!face.childElementCount) face.append(...parts.map(card));
		parts.forEach((part, i) => flip(face.children[i], part));
	}
	// The second hand never runs backwards at the top of the minute.
	hand.style.transform = `rotate(${(h % 12) * 30 + m / 2}deg)`;
	minute.style.transform = `rotate(${m * 6 + s / 10}deg)`;
	second.style.transform = `rotate(${(Math.floor(now / 60000) % 1000) * 360 + s * 6}deg)`;
	const day = (h * 60 + m) / 1440;
	$("[data-day]").style.transform = `scaleX(${day})`;
	$("[data-day-text]").textContent = `${Math.round(day * 100)} %`;
	if (today !== now.toDateString()) month(now);
	setTimeout(tick, 1000 - (Date.now() % 1000));
}

function month(now) {
	today = now.toDateString();
	$("[data-date]").textContent = now.toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" });
	$("[data-month]").textContent = now.toLocaleDateString("en", { month: "long", year: "numeric" });
	const blank = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
	const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
	const cells = [..."SMTWTFS", ...Array(blank).fill(""), ...Array.from({ length: days }, (_, i) => i + 1)];
	$("[data-cal]").innerHTML = cells.map((x) => `<span${x === now.getDate() ? ' class="on"' : ""}>${x}</span>`).join("");
}
tick();

const dialog = $("[data-dialog]");
$$("[data-full]").forEach((b) => b.addEventListener("click", () => dialog.showModal()));
dialog.addEventListener("click", () => dialog.close());

/* ---- The record. The one in the name and the one on the deck play the same song. */

const SONGS = [
	{ title: "Slow Tide", artist: "Paper Lanterns", length: 200, label: ["#e9b949", "#c2402c", "#233a5e"] },
	{ title: "Night Ferry", artist: "The Weekenders", length: 247, label: ["#263a7a", "#f0d9a8", "#111a3a"] },
	{ title: "Cane Fields", artist: "Loma and Sons", length: 184, label: ["#7fb069", "#fff3d6", "#2e5339"] },
];
let song = 0;
let at = 119;
let playing = !calm.matches;
const clock = (s) => `${Math.floor(s / 60)}:${two(s % 60)}`;

function play() {
	const { title, artist, length, label } = SONGS[song];
	root.toggleAttribute("data-playing", playing);
	root.style.setProperty("--at", at / length);
	label.forEach((colour, i) => root.style.setProperty(`--l${i}`, colour));
	$("[data-title]").textContent = title;
	$("[data-artist]").textContent = artist;
	$("[data-at]").textContent = clock(at);
	$("[data-length]").textContent = clock(length);
	$("[data-played]").style.transform = `scaleX(${at / length})`;
	$$("[data-play]").forEach((b) => b.setAttribute("aria-pressed", playing));
}
function skip(by) {
	song = (song + by + SONGS.length) % SONGS.length;
	at = 0;
	play();
}
$$("[data-play]").forEach((b) => (b.onclick = () => ((playing = !playing), play())));
$$("[data-skip]").forEach((b) => (b.onclick = () => skip(+b.dataset.skip)));
setInterval(() => {
	if (!playing || document.hidden) return;
	if (++at > SONGS[song].length) skip(1);
	else play();
}, 1000);
play();

/* ---- Water, volume and the note */

let glasses = 4;
const water = $("[data-water]");
function pour() {
	water.style.setProperty("--full", glasses / 8);
	$("[data-litres]").textContent = `${glasses / 4} L`;
}
water.onclick = () => {
	glasses = glasses === 8 ? 0 : glasses + 1;
	pour();
	if (glasses === 8) notify("Two litres today", "Tap once more to start again.");
};
pour();

const range = $("[data-range]");
range.oninput = () => {
	$("[data-volume]").textContent = `${range.value}%`;
	$("[data-fill]").style.transform = `scaleY(${range.value / 100})`;
};
range.oninput();

const ink = $("[data-ink]");
let line;
const spot = (e) => {
	const box = ink.getBoundingClientRect();
	return `${(((e.clientX - box.left) / box.width) * 300).toFixed(1)} ${(((e.clientY - box.top) / box.height) * 300).toFixed(1)}`;
};
ink.onpointerdown = (e) => {
	ink.setPointerCapture(e.pointerId);
	line = document.createElementNS("http://www.w3.org/2000/svg", "path");
	line.setAttribute("d", `M${spot(e)}l.1 0`);
	ink.append(line);
	$("[data-hint]").hidden = true;
};
ink.onpointermove = (e) => line?.setAttribute("d", `${line.getAttribute("d")}L${spot(e)}`);
ink.onpointerup = ink.onpointercancel = () => (line = undefined);
$("[data-wipe]").onclick = () => {
	ink.replaceChildren();
	$("[data-hint]").hidden = false;
};

/* ---- A notification that drops in over anything */

const NEWS = [
	["Maya", "Running ten minutes late, order me a coffee"],
	["Calendar", "Design review in 10 minutes"],
	["Claude Code", "Tests pass. Allow the push?"],
	["Time to look away", "Twenty seconds, something far"],
];
let told = 0;
let leave;
function notify(title, text) {
	const box = $("[data-popup]");
	$("b", box).textContent = title;
	$("p span", box).textContent = text;
	box.hidden = true;
	void box.offsetWidth; // so the drop plays again
	box.hidden = false;
	clearTimeout(leave);
	leave = setTimeout(() => (box.hidden = true), 5200);
}
$$("[data-notify]").forEach((b) => (b.onclick = () => notify(...NEWS[told++ % NEWS.length])));

/* ---- Windows on two monitors. The tablet holds the icons, the desk behind shows what they do. */

const OPEN = [
	{ name: "Browser", on: 0, icon: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>' },
	{ name: "Code", on: 0, icon: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14"/>' },
	{ name: "Music", on: 1, icon: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>' },
	{ name: "Chat", on: 1, icon: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>' },
];
for (const each of OPEN) {
	each.window = Object.assign(document.createElement("div"), { className: `win w-${each.name.toLowerCase()}`, innerHTML: `<span>${each.name}</span><i></i>` });
	each.key = Object.assign(document.createElement("button"), { type: "button", className: "app", innerHTML: `<svg viewBox="0 0 24 24" aria-hidden="true">${each.icon}</svg>${each.name}` });
	drag(each);
}

const place = () => {
	for (const each of OPEN) {
		$(`[data-screen="${each.on}"]`).append(each.window);
		$(`[data-icons="${each.on}"]`).append(each.key);
	}
};

// Everything that changes place glides from where it was seen last.
function move(each, to) {
	const all = OPEN.flatMap((x) => [x.window, x.key]);
	const before = all.map((el) => el.getBoundingClientRect());
	each.key.style.translate = "";
	each.on = to;
	place();
	$("[data-moved]").textContent = `${each.name} is on ${to ? "Laptop" : "Studio 27"}`;
	if (calm.matches) return;
	all.forEach((el, i) => {
		const now = el.getBoundingClientRect();
		const [x, y] = [before[i].left - now.left, before[i].top - now.top];
		if (!x && !y) return;
		el.animate([{ transform: `translate(${x}px, ${y}px) scale(${before[i].width / now.width}, ${before[i].height / now.height})` }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(0.2, 0.9, 0.25, 1)" });
	});
}

function drag(each) {
	const { key } = each;
	let from;
	let moved = false;
	key.onpointerdown = (e) => {
		from = [e.clientX, e.clientY];
		moved = false;
		key.setPointerCapture(e.pointerId);
	};
	key.onpointermove = (e) => {
		if (!from) return;
		const [x, y] = [e.clientX - from[0], e.clientY - from[1]];
		if (!moved && Math.hypot(x, y) < 6) return;
		moved = true;
		key.classList.add("held");
		key.style.translate = `${x}px ${y}px`;
	};
	key.onpointerup = key.onpointercancel = (e) => {
		if (!from) return;
		from = undefined;
		key.classList.remove("held");
		if (!moved) return;
		const boxes = $$(".box").map((b) => b.getBoundingClientRect());
		const over = e.type === "pointerup" ? boxes.findIndex((b) => e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) : -1;
		move(each, over < 0 ? each.on : over);
	};
	key.onclick = () => {
		if (!moved) {
			move(each, 1 - each.on);
			key.focus({ preventScroll: true });
		}
		moved = false;
	};
}
place();

/* ---- Downloads. Without this, or without GitHub's answer, every button opens the page of the latest release. */

// Macs and Linux have several files to choose from, so their button leads to the list.
const FILES = { Android: ["Get the Android app", "Companion\\.apk$"], Linux: ["Download for Linux"], Mac: ["Download for Mac"], Windows: ["Download for Windows", "x64-setup\\.exe$"] };
const agent = navigator.userAgent;
const system = /Android/.test(agent) ? "Android" : /iPhone|iPad/.test(agent) ? "Windows" : /Mac/.test(agent) ? "Mac" : /Linux/.test(agent) ? "Linux" : "Windows";
const mainButton = $("[data-main]");
const [label, file] = FILES[system];
mainButton.textContent = label;
if (file) mainButton.dataset.asset = file;
else mainButton.href = "#download";
if (system !== "Windows") mainButton.nextElementSibling.textContent = "All downloads";

fetch("https://api.github.com/repos/TusharDwarka/DodoHub/releases/latest")
	.then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
	.then(({ tag_name, assets }) => {
		$("[data-version]").textContent = tag_name.replace(/^v/, "");
		for (const a of $$("[data-asset]")) {
			const file = assets.find((x) => new RegExp(a.dataset.asset).test(x.name));
			if (file?.browser_download_url.startsWith("https://github.com/TusharDwarka/DodoHub/")) {
				a.href = file.browser_download_url;
				a.title = `${file.name}, ${Math.round(file.size / 1e6)} MB`;
			}
		}
	})
	.catch(() => {});

$$("[data-copy]").forEach((b) => {
	b.onclick = async () => {
		await navigator.clipboard.writeText(b.previousElementSibling.textContent);
		b.textContent = "Copied";
		setTimeout(() => (b.textContent = "Copy"), 1600);
	};
});

/* ---- The dodo looks where you point, and nothing turns while it is out of sight. */

const eye = $(".glint");
const bird = $(".dodo");
addEventListener("pointermove", (e) => {
	if (scrollY > innerHeight) return;
	const box = bird.getBoundingClientRect();
	const angle = Math.atan2(e.clientY - box.top - box.height * 0.18, e.clientX - box.left - box.width * 0.4);
	eye.style.transform = `translate(${Math.cos(angle) * 4 - 3}px, ${Math.sin(angle) * 4 + 3}px)`;
}, { passive: true });

const seen = new IntersectionObserver((list) => list.forEach((x) => x.target.classList.toggle("away", !x.isIntersecting)));
$$(".word, .t-player").forEach((el) => seen.observe(el));
