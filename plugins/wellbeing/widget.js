const { html, hooks, live: state = window.DashHub.state, editing, registerWidget, run, Key, Icon, Empty, t } = window.DashHub;

const data = () => state.value.wellbeing;
const off = (icon) => html`<${Empty} icon=${icon} title=${t("wellbeing.name")} hint=${t("wellbeing.turn_it_on")} />`;

function Water({ w }) {
	const s = data();
	if (!s) return off("water");
	return html`
		<div class="wb-water">
			<${Key} class="wb-pour" label=${t("wellbeing.add_a_glass", { glass: s.glass, said: s.said, goal: s.goal_said })} onPress=${() => run(w, "wellbeing.drink")}>
				<span class="wb-level" style=${{ transform: `translateY(${(1 - s.part) * 100}%)` }} aria-hidden="true">
					<svg key=${s.ml} class="wb-wave" viewBox="0 0 200 12" preserveAspectRatio="none">
						<path d="M0 6q12.500-6 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0V13H0z" />
					</svg>
				</span>
				<span class="wb-said">
					<b data-fit>${s.said}</b>
					<span>${s.reached ? t("wellbeing.goal_reached") : t("wellbeing.of_goal", { goal: s.goal_said })}</span>
				</span>
				<span class="wb-week" aria-hidden="true">${s.week.map((part, i) => html`<i key=${i}><u style=${{ transform: `scaleY(${part})` }} /></i>`)}</span>
				<span class="wb-add"><${Icon} name="plus" size=${16} />${s.glass}</span>
			<//>
			${s.ml > 0 && html`<${Key} class="wb-undo" label=${t("wellbeing.undo")} onPress=${() => run(w, "wellbeing.undo")}><${Icon} name="undo" size=${18} /><//>`}
		</div>`;
}

const R = 20, C = 2 * Math.PI * R;

function Breaks({ w }) {
	const list = data()?.breaks;
	if (!list) return off("eye");
	if (!list.length) return html`<${Empty} icon="eye" title=${t("wellbeing.breaks_title")} hint=${t("wellbeing.breaks_off")} />`;
	return html`
		<div class="wb-breaks">
			${list.map((b) => html`
				<${Key} key=${b.kind} class=${`wb-break${b.due ? " due" : ""}`}
					label=${`${t(`wellbeing.${b.kind}`)}, ${b.due ? t("wellbeing.now") : t("wellbeing.in_n_min", { n: b.left })}. ${t("wellbeing.rested")}`}
					onPress=${() => run(w, "wellbeing.rested", { kind: b.kind })}>
					<span class="wb-ring">
						<svg viewBox="0 0 48 48" aria-hidden="true">
							<circle cx="24" cy="24" r=${R} />
							<circle class="arc" cx="24" cy="24" r=${R} stroke-dasharray=${`${C * (b.due ? 1 : 1 - b.left / b.every)} ${C}`} transform="rotate(-90 24 24)" />
						</svg>
						<${Icon} name=${b.kind === "eyes" ? "eye" : "walk"} size=${20} />
					</span>
					<span class="wb-what">
						<b>${t(`wellbeing.${b.kind}`)}</b>
						<span>${b.due ? t(`wellbeing.${b.kind}_how`) : t("wellbeing.in_n_min", { n: b.left })}</span>
					</span>
				<//>`)}
		</div>`;
}

const STEPS = ["in", "hold", "out", "hold"];

function Breathe({ w }) {
	const [step, setStep] = hooks.useState(-1);
	const times = String(w.pattern || "5-0-5-0").split("-").map(Number);
	hooks.useEffect(() => {
		if (step < 0) return;
		// Ten minutes at most, for someone who walks away from it.
		if (step >= 4 * Math.ceil(600 / times.reduce((a, b) => a + b, 0))) return setStep(-1);
		if (!times[step % 4]) return setStep(step + 1);
		const id = setTimeout(() => setStep(step + 1), times[step % 4] * 1000);
		return () => clearTimeout(id);
	}, [step, w.pattern]);
	const now = step < 0 ? "" : STEPS[step % 4];
	const big = now === "in" || (now === "hold" && step % 4 === 1);
	return html`
		<${Key} class=${`wb-breathe${big ? " big" : ""}`} label=${t(step < 0 ? "wellbeing.breathe_start" : "wellbeing.breathe_stop")} onPress=${() => !editing.value && setStep(step < 0 ? 0 : -1)}>
			<span class="wb-lungs" style=${{ "--secs": `${times[step % 4] || 1}s` }} aria-hidden="true"><i /><i /><i /></span>
			<span class="wb-cue" aria-live="polite">${step < 0 ? t("wellbeing.breathe_start") : t(`wellbeing.${now}`)}</span>
		<//>`;
}

registerWidget("wellbeing.water", Water);
registerWidget("wellbeing.breaks", Breaks);
registerWidget("wellbeing.breathe", Breathe);
