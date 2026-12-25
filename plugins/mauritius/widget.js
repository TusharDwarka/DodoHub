const { html, live: state = window.DashHub.state, registerWidget, Icon, Key, Empty, openSheet, t, locale, now } = window.DashHub;

const ZONE = "Indian/Mauritius";
const STALE = 3600;
const time = (ts) => new Date(ts * 1000).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", timeZone: ZONE });
const iso = (ts) => new Date(ts * 1000).toLocaleDateString("sv", { timeZone: ZONE });
const away = (day) => Math.round((Date.parse(day) - Date.parse(iso(now()))) / 864e5);
const long = (day, weekday = "long") => new Date(`${day}T12:00:00Z`).toLocaleDateString(locale(), { weekday, day: "numeric", month: weekday, timeZone: "UTC" });

function dayName(day) {
  const n = away(day);
  return n === 0 ? t("mauritius.today") : n === 1 ? t("mauritius.tomorrow") : long(day, "short");
}

// What to show while a source has never answered. Null once there is something to read.
function waiting(source, icon, title) {
  const s = state.value.mauritius;
  if (s?.[source]) return null;
  return s?.failed?.includes(source)
    ? html`<${Empty} icon="wifi-off" title=${t("mauritius.unreachable")} hint=${t("mauritius.unreachable_hint")} />`
    : html`<${Empty} icon=${icon} title=${title} hint=${t("mauritius.loading")} />`;
}

const Head = ({ icon, title, side }) => html`
  <span class="mauritius-head"><${Icon} name=${icon} size=${18} /><span class="mauritius-name">${title}</span>${side && html`<span class="mauritius-side">${side}</span>`}</span>`;

// Quiet weather is only claimed from a recent answer: with no network in a storm, the last one says nothing about now.
function checked() {
  const read = state.value.mauritius.read?.weather ?? 0;
  const old = now() - read > STALE;
  return { old, line: t(old ? "mauritius.not_checked_since" : "mauritius.checked_at", { time: time(read) }) };
}

function BulletinSheet() {
  const sky = state.value.mauritius?.weather;
  if (!sky) return html`<div class="sheet-body"><${Empty} icon="wifi-off" title=${t("mauritius.unreachable")} /></div>`;
  const { old, line } = checked();
  const lines = (text) => text.split("\n").map((p, i) => html`<p key=${i}>${p}</p>`);
  return html`
    <div class="sheet-body">
      <h2 class="sheet-title">${sky.kind ? sky.title || t(`mauritius.${sky.kind}`) : t(old ? "mauritius.warnings" : "mauritius.no_warning")}</h2>
      <p class=${`sheet-sub${old ? " mauritius-old" : ""}`}>${line}</p>
      <div class="mauritius-read" data-noswipe>
        ${lines(sky.text)}
        ${sky.notices.length > 0 && html`<h3>${t("mauritius.notices")}</h3><ul>${sky.notices.map((n) => html`<li key=${n.text}>${n.text}</li>`)}</ul>`}
        <h3>${sky.forecast.title || t("mauritius.forecast")}</h3>
        ${lines(sky.forecast.text)}
      </div>
    </div>`;
}

function Weather() {
  const wait = waiting("weather", "alert", t("mauritius.warnings"));
  if (wait) return wait;
  const sky = state.value.mauritius.weather;
  const { old, line } = checked();
  const title = sky.kind ? sky.title || t(`mauritius.${sky.kind}`) : t(old ? "mauritius.warnings" : "mauritius.no_warning");
  return html`
    <${Key} class=${`mauritius mauritius-sky mauritius-${sky.level}`} label=${`${title}. ${t("mauritius.open_bulletin")}`} onPress=${() => openSheet(BulletinSheet, {})}>
      <${Head} icon=${sky.kind || old ? "alert" : "check"} title=${title} />
      ${sky.kind && html`<span class="mauritius-text mauritius-said">${sky.text}</span>`}
      ${sky.level !== "alert" && html`<span class="mauritius-text">${sky.forecast.brief}</span>`}
      <span class=${`mauritius-foot${old ? " mauritius-old" : ""}`}>${line}</span>
    <//>`;
}

function Power() {
  const wait = waiting("power", "bolt", t("mauritius.power_cuts"));
  if (wait) return wait;
  const s = state.value.mauritius;
  const all = s.power.filter((c) => c.end > now());
  const rows = all.filter((c) => c.near);
  const elsewhere = all.length - rows.length;
  if (!rows.length) return html`<${Empty} icon="check" title=${t(s.area ? "mauritius.no_cut_near" : "mauritius.no_cut")} hint=${elsewhere ? t("mauritius.n_elsewhere", { n: elsewhere }) : undefined} />`;
  return html`
    <div class="mauritius">
      <${Head} icon="bolt" title=${t("mauritius.power_cuts")} side=${rows.length} />
      <ul class="mauritius-list" data-noswipe>
        ${rows.map((c) => html`
          <li key=${c.id} class=${c.start <= now() ? "mauritius-on" : ""}>
            <span class="mauritius-when"><b>${c.start <= now() ? t("mauritius.now") : dayName(iso(c.start))}</b><span>${time(c.start)} – ${time(c.end)}</span></span>
            <span class="mauritius-where"><b>${c.place}</b><span>${c.streets}</span></span>
          </li>`)}
        ${!s.area && html`<li class="mauritius-hint">${t("mauritius.choose_district")}</li>`}
      </ul>
    </div>`;
}

function Holidays() {
  const wait = waiting("holidays", "calendar", t("mauritius.holidays"));
  if (wait) return wait;
  const [next, ...rest] = state.value.mauritius.holidays.filter((h) => away(h.day) >= 0);
  if (!next) return html`<${Empty} icon="calendar" title=${t("mauritius.holidays")} />`;
  const n = away(next.day);
  const unsure = (h) => h.unsure && html`<i>${t("mauritius.to_be_confirmed")}</i>`;
  return html`
    <div class="mauritius">
      <${Head} icon="calendar" title=${t("mauritius.holidays")} />
      <div class="mauritius-next">
        <b data-fit="0.6">${n < 2 ? dayName(next.day) : new Intl.RelativeTimeFormat(locale()).format(n, "day")}</b>
        <span>${next.name}</span>
        <span class="mauritius-foot">${long(next.day)} ${unsure(next)}</span>
      </div>
      <ul class="mauritius-list mauritius-days" data-noswipe>
        ${rest.map((h) => html`<li key=${h.day + h.name}><span>${h.name} ${unsure(h)}</span><span class="mauritius-when">${long(h.day, "short")}</span></li>`)}
      </ul>
    </div>`;
}

function Rates({ w }) {
  const wait = waiting("rates", "coin", t("mauritius.rates"));
  if (wait) return wait;
  const s = state.value.mauritius;
  const picked = (w.currencies ?? ["USD", "EUR", "GBP", "INR", "ZAR", "AUD"]).filter((c) => s.rates[c]);
  const amount = (n) => n.toLocaleString(locale(), n < 1 ? { maximumSignificantDigits: 3 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return html`
    <div class="mauritius">
      <${Head} icon="coin" title=${t("mauritius.rates")} />
      <ul class="mauritius-list mauritius-money" data-noswipe>
        ${picked.map((c) => html`<li key=${c}><span>1 ${c}</span><b>${t("mauritius.rupees", { n: amount(s.rates[c]) })}</b></li>`)}
      </ul>
      <span class="mauritius-foot">${t("mauritius.rates_from", { day: long(iso(s.read.rates), "short") })}</span>
    </div>`;
}

registerWidget("mauritius.weather", Weather);
registerWidget("mauritius.power", Power);
registerWidget("mauritius.holidays", Holidays);
registerWidget("mauritius.rates", Rates);
