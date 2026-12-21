import { jdAtNoon, solarLongitudeAt } from "./astro";
/* The companion systems, drawn four ways.
 *
 * Legacy keeps its own code path in render.ts, untouched. Everything here
 * serves the newer layouts, which share one rule: read the vault's theme
 * variables rather than painting a fixed dark panel, so a light vault and a
 * dark one both look intended.
 *
 *   ledger — ten rows on a shared baseline; the eye runs down one column.
 *   dial   — one ring per calendar, each cut into its own months, all turned
 *            so today stands at twelve o'clock. Past lies left, future right.
 *   pie    — ten wedges round a hub that carries the moon.
 *
 * (The fourth, "cards", reuses the legacy card markup under new styles and so
 * needs no renderer of its own.)
 *
 * The drawings stay plain SVG: no canvas, no animation loop, no library. A
 * dial costs ~160 paths, built once per render. */

import type { CalendarData, CalendarEntry, CalendarKey } from "./engine";
import { ALL_CALENDARS, CALENDAR_INFO, EMOJIS } from "./calendars";
import { monthLabel, ringWindow } from "./yearmap";
import type { Segment } from "./yearmap";
import type { HolidayHit } from "./holidays";

export type Layout = "legacy" | "cards" | "ledger" | "dial" | "pie";

export const LAYOUTS: Layout[] = ["legacy", "cards", "ledger", "dial", "pie"];

export const LAYOUT_NAMES: Record<Layout, string> = {
	legacy: "Legacy (the original cards)",
	cards: "Cards",
	ledger: "Ledger",
	dial: "Dial (a ring per calendar)",
	pie: "Pie (a wedge per calendar)"
};

export interface StageCtx {
	host: HTMLElement;
	data: CalendarData;
	leadKey: CalendarKey;
	dateStr: string;
	accent: (key: CalendarKey) => string;
	/** Toggle a system's mythos in the featured card; `el` wears the active mark. */
	pick: (key: CalendarKey, el: HTMLElement) => void;
	/** Holidays per day for a Gregorian year, keyed "MM-DD". */
	holidaysFor: (year: number) => Map<string, HolidayHit[]>;
	/** Tonight's moon, when the block shows one. */
	moon: { emoji: string; pct: number; name: string; open: () => void } | null;
	/** Knobs on the dial's rim at the turns of the solar year. */
	seasons: "four" | "two" | "off";
	/** Draw the holiday dots on the dial. */
	feastDots: boolean;
	/** An element the dial should seat under its readout (the feast strip,
	 *  when the block runs compact). */
	sideExtra: HTMLElement | null;
	/** Open the year view on a day, given as an ISO date. */
	openWheel: (iso: string) => void;
}

const SVG_NS = "http://www.w3.org/2000/svg";
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Attrs = Record<string, string | number>;

function svg<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K, attrs: Attrs = {}): SVGElementTagNameMap[K] {
	const el = parent.ownerDocument.createElementNS(SVG_NS, tag);
	for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
	parent.appendChild(el);
	return el;
}

const rad = (deg: number): number => ((deg - 90) * Math.PI) / 180;
const pt = (r: number, deg: number): string =>
	`${(r * Math.cos(rad(deg))).toFixed(2)} ${(r * Math.sin(rad(deg))).toFixed(2)}`;

/** An annular sector: degrees clockwise from twelve o'clock. */
function sector(r1: number, r2: number, a0: number, a1: number): string {
	const large = a1 - a0 > 180 ? 1 : 0;
	return (
		`M ${pt(r2, a0)} A ${r2} ${r2} 0 ${large} 1 ${pt(r2, a1)} ` +
		`L ${pt(r1, a1)} A ${r1} ${r1} 0 ${large} 0 ${pt(r1, a0)} Z`
	);
}

const shortDate = (iso: string): string => {
	const [, m, d] = iso.split("-").map(Number);
	return `${MONTH_ABBR[m - 1]} ${d}`;
};

const others = (leadKey: CalendarKey): CalendarKey[] => ALL_CALENDARS.filter((k) => k !== leadKey);

/* ==========================================================================
   Ledger
   ========================================================================== */

/** One row: glyph, name, date, then month and year. Shared by the ledger
 * layout and the dial's readout column. */
function ledgerRow(
	list: HTMLElement,
	ctx: StageCtx,
	key: CalendarKey,
	cal: CalendarEntry,
	monthOnly = false,
	onPick?: () => void
): HTMLElement {
	const row = list.createDiv({ cls: "ed-row" });
	row.setAttribute("data-calendar", key);
	row.setAttribute("role", "button");
	row.tabIndex = 0;
	row.setCssProps({ "--c": ctx.accent(key) });
	row.createSpan({ cls: "ed-row-glyph", text: EMOJIS[key] ?? "📅" });
	row.createSpan({ cls: "ed-row-name", text: cal.name });
	row.createSpan({ cls: "ed-row-date", text: cal.date || "—" });
	// Beside the dial the hub already carries the year, so the row keeps to
	// the month and never has to clip.
	const month = monthLabel(key, cal.month);
	const rest = row.createSpan({ cls: "ed-row-rest", text: monthOnly ? month : `${month}, ${cal.year}` });
	rest.title = `${cal.month}, ${cal.year}`;
	if (cal.holiday) {
		row.addClass("has-holiday");
		row.title = cal.holiday;
	}
	const go = onPick ?? (() => ctx.pick(key, row));
	row.addEventListener("click", (e) => {
		e.stopPropagation();
		go();
	});
	row.addEventListener("keydown", (e: KeyboardEvent) => {
		if (e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			go();
		}
	});
	return row;
}

export function renderLedger(ctx: StageCtx): void {
	const list = ctx.host.createDiv({ cls: "ed-ledger" });
	for (const key of others(ctx.leadKey)) {
		const cal = ctx.data[key];
		if (cal) ledgerRow(list, ctx, key, cal);
	}
}

/* ==========================================================================
   Dial
   ========================================================================== */

const DIAL_OUTER = 192;
const DIAL_HUB = 62;
const LEAD_BAND = 17;

export function renderDial(ctx: StageCtx): void {
	const wrap = ctx.host.createDiv({ cls: "ed-dial-wrap" });
	const figure = wrap.createDiv({ cls: "ed-dial" });
	// The side column holds the readout, and swaps to a detail card on a click.
	// The swap happens in place: nothing above the pointer changes height, so
	// the thing just clicked stays under the cursor.
	const side = wrap.createDiv({ cls: "ed-dial-side" });
	const list = side.createDiv({ cls: ["ed-ledger", "ed-ledger-side"] });
	const detail = side.createDiv({ cls: "ed-dial-detail" });

	// The lead system takes the outer ring, where its month names fit.
	const order: CalendarKey[] = [ctx.leadKey, ...others(ctx.leadKey)];
	const win = ringWindow(ctx.dateStr, ALL_CALENDARS);
	const span = 360 / win.days;
	// Today's cell straddles twelve o'clock; its centre sits exactly on it.
	const angle = (offset: number): number => (offset - win.today - 0.5) * span;

	// No aria-label on anything inside the SVG: Obsidian's tooltip delegate
	// calls an HTMLElement-only method on whatever carries one, and throws on
	// an SVG node.
	// A hidden line of text, not an aria-label: Obsidian also turns every
	// aria-label into a hover tooltip, which would trail the pointer round the dial.
	figure.createSpan({ cls: "ed-sr", text: "The year as each calendar divides it, with today at the top." });
	const root = svg(figure, "svg", { viewBox: "-214 -214 428 428", class: "ed-dial-svg" });

	const band = (DIAL_OUTER - LEAD_BAND - DIAL_HUB) / (order.length - 1);
	const groups = new Map<CalendarKey, SVGGElement>();
	const rows = new Map<CalendarKey, HTMLElement>();
	const nowSeg = new Map<CalendarKey, { seg: Segment; el: SVGElement }>();
	const feasts = new Map<CalendarKey, { offset: number; labels: string[] }[]>();

	const rel = (n: number): string =>
		n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? `in ${n} days` : `${-n} days ago`;
	const longDate = (iso: string): string => {
		const [y, m, d] = iso.split("-").map(Number);
		const wd = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
		return `${wd}, ${MONTH_ABBR[m - 1]} ${d}, ${y}`;
	};

	// --- Hub ---------------------------------------------------------------
	const hubLayer = svg(root, "g", { class: "ed-hub" });
	svg(hubLayer, "circle", { r: DIAL_HUB - 4, class: "ed-hub-disc" });
	const hubName = svg(hubLayer, "text", { y: -27, class: "ed-hub-name" });
	const hubDate = svg(hubLayer, "text", { y: 3, class: "ed-hub-date" });
	const hubMonth = svg(hubLayer, "text", { y: 21, class: "ed-hub-month" });
	const hubYear = svg(hubLayer, "text", { y: 35, class: "ed-hub-year" });

	const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
	const hub = (key: CalendarKey, name: string, big: string, mid: string, small: string) => {
		hubLayer.style.setProperty("--c", ctx.accent(key));
		hubName.textContent = clip(name, 18);
		hubDate.textContent = big;
		hubDate.classList.toggle("is-long", big.length > 5 && big.length <= 9);
		hubDate.classList.toggle("is-xlong", big.length > 9);
		hubMonth.textContent = clip(mid, 22);
		hubYear.textContent = clip(small, 26);
		root.classList.toggle("has-hot", key !== ctx.leadKey);
		for (const [k, g] of groups) g.classList.toggle("is-hot", k === key);
		for (const [k, r] of rows) r.toggleClass("is-hot", k === key);
	};
	const hubCal = (key: CalendarKey) => {
		const cal = ctx.data[key];
		if (!cal) return;
		hub(
			key,
			cal.name,
			cal.date || "—",
			monthLabel(key, cal.month),
			key === "mayan" ? cal.year : cal.year.replace(/ · .*$/, "")
		);
	};
	const hubFeast = (key: CalendarKey, offset: number, labels: string[]) =>
		hub(key, rel(offset - win.today), shortDate(win.iso[offset]), labels[0], ctx.data[key]?.name ?? "");
	const hubSeg = (key: CalendarKey, seg: Segment) =>
		hub(
			key,
			ctx.data[key]?.name ?? "",
			seg.label,
			`${shortDate(win.iso[seg.start])} – ${shortDate(win.iso[seg.end - 1])}`,
			seg.start <= win.today && win.today < seg.end
				? `day ${win.today - seg.start + 1} of ${seg.end - seg.start}`
				: seg.start > win.today
					? `begins ${rel(seg.start - win.today)}`
					: `ended ${rel(seg.end - 1 - win.today)}`
		);

	// --- Selection: one thing locked at a time ------------------------------
	let locked: string | null = null;
	let restHub: () => void = () => hubCal(ctx.leadKey);
	const marker = svg(root, "path", { class: "ed-marker", d: "" });

	const unlock = () => {
		locked = null;
		side.removeClass("is-detail");
		root.classList.remove("is-locked");
		root.querySelectorAll(".is-picked").forEach((el) => el.classList.remove("is-picked"));
		marker.setAttribute("d", "");
		restHub = () => hubCal(ctx.leadKey);
		restHub();
	};

	const lock = (
		id: string,
		key: CalendarKey,
		picked: Element | null,
		at: number | null,
		showHub: () => void,
		build: (el: HTMLElement) => void
	) => {
		if (locked === id) {
			unlock();
			return;
		}
		locked = id;
		root.classList.add("is-locked");
		root.querySelectorAll(".is-picked").forEach((el) => el.classList.remove("is-picked"));
		picked?.classList.add("is-picked");
		marker.setAttribute("d", at === null ? "" : `M ${pt(DIAL_HUB - 3, at)} L ${pt(DIAL_OUTER + 3, at)}`);
		restHub = showHub;
		showHub();

		detail.empty();
		detail.setCssProps({ "--c": ctx.accent(key) });
		const close = detail.createEl("button", { cls: "ed-detail-close", text: "×" });
		close.setAttribute("aria-label", "Back to the eleven dates");
		close.title = "Back to the eleven dates";
		close.addEventListener("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			unlock();
		});
		build(detail);
		side.addClass("is-detail");
	};

	const feastLine = (el: HTMLElement, key: CalendarKey, f: { offset: number; labels: string[] }) => {
		const row = el.createDiv({ cls: "ed-detail-feast" });
		row.createSpan({ cls: "ed-detail-feast-when", text: shortDate(win.iso[f.offset]) });
		row.createSpan({ cls: "ed-detail-feast-label", text: f.labels.join(" · ") });
		row.createSpan({ cls: "ed-detail-feast-rel", text: rel(f.offset - win.today) });
		row.addEventListener("click", (e) => {
			e.stopPropagation();
			pickFeast(key, f);
		});
	};

	const pickSeg = (key: CalendarKey, seg: Segment, el: Element) => {
		const cal = ctx.data[key];
		if (!cal) return;
		lock(`seg:${key}:${seg.start}`, key, el, null, () => hubSeg(key, seg), (d) => {
			const len = seg.end - seg.start;
			const cut = seg.start === 0 || seg.end === win.days;
			const isNow = seg.start <= win.today && win.today < seg.end;
			d.createDiv({ cls: "ed-detail-kicker", text: `${EMOJIS[key] ?? "📅"} ${cal.name}` });
			d.createDiv({ cls: "ed-detail-title", text: seg.label });
			d.createDiv({
				cls: "ed-detail-line",
				text:
					`${shortDate(win.iso[seg.start])} – ${shortDate(win.iso[seg.end - 1])}` +
					(cut ? " · runs past this view" : ` · ${len} days`)
			});
			d.createDiv({
				cls: "ed-detail-status",
				text: isNow
					? `Today: ${cal.date} ${monthLabel(key, cal.month)}, ${cal.year}`
					: seg.start > win.today
						? `Begins ${rel(seg.start - win.today)}`
						: `Ended ${rel(seg.end - 1 - win.today)}`
			});
			const inside = (feasts.get(key) ?? []).filter((f) => f.offset >= seg.start && f.offset < seg.end);
			if (inside.length) {
				const box = d.createDiv({ cls: "ed-detail-feasts" });
				box.createDiv({ cls: "ed-detail-kicker", text: inside.length === 1 ? "1 holiday" : `${inside.length} holidays` });
				for (const f of inside) feastLine(box, key, f);
			}
			if (isNow) d.createDiv({ cls: "ed-detail-mythos", text: CALENDAR_INFO[key]?.mythos ?? "" });
		});
	};

	const pickFeast = (key: CalendarKey, f: { offset: number; labels: string[] }) => {
		const iso = win.iso[f.offset];
		const dot = root.querySelector(`.ed-feast[data-id="${key}:${f.offset}"]`);
		lock(`feast:${key}:${f.offset}`, key, dot, angle(f.offset + 0.5), () => hubFeast(key, f.offset, f.labels), (d) => {
			const then = win.rows[f.offset]?.[key];
			d.createDiv({ cls: "ed-detail-kicker", text: `${EMOJIS[key] ?? "📅"} ${ctx.data[key]?.name ?? ""}` });
			for (const label of f.labels) d.createDiv({ cls: ["ed-detail-title", "is-feast"], text: label });
			d.createDiv({ cls: "ed-detail-line", text: longDate(iso) });
			d.createDiv({ cls: "ed-detail-status", text: rel(f.offset - win.today).replace(/^./, (c) => c.toUpperCase()) });
			if (then && key !== "gregorian") {
				d.createDiv({
					cls: "ed-detail-line",
					text: `${then.date} ${monthLabel(key, then.month)}, ${then.year}`
				});
			}
			const go = d.createEl("button", { cls: "ed-detail-action", text: "Show in the year view" });
			go.addEventListener("click", (e) => {
				e.preventDefault();
				e.stopPropagation();
				ctx.openWheel(iso);
			});
		});
	};

	// --- Rings ---------------------------------------------------------------
	let outer = DIAL_OUTER;
	const dotLayers: (() => void)[] = [];
	order.forEach((key, idx) => {
		const ring = win.rings[key];
		const thick = idx === 0 ? LEAD_BAND : band;
		const r2 = outer;
		const r1 = outer - thick + 1.6;
		outer -= thick;
		if (!ring) return;

		const g = svg(root, "g", { class: "ed-ring", "data-calendar": key });
		g.style.setProperty("--c", ctx.accent(key));
		groups.set(key, g);

		ring.segments.forEach((seg, i) => {
			const a0 = angle(seg.start) + 0.3;
			const a1 = angle(seg.end) - 0.3;
			if (a1 <= a0) return;
			const current = seg.start <= win.today && win.today < seg.end;
			const path = svg(g, "path", { d: sector(r1, r2, a0, a1), class: "ed-seg" });
			if (current) {
				path.classList.add("is-now");
				nowSeg.set(key, { seg, el: path });
			} else if (seg.end <= win.today) path.classList.add("is-past");
			if (i % 2) path.classList.add("is-alt");
			path.addEventListener("click", (e) => {
				e.stopPropagation();
				pickSeg(key, seg, path);
			});

			// Only the outer ring has room for names.
			if (idx === 0 && a1 - a0 > 13) {
				const mid = (a0 + a1) / 2;
				const [x, y] = pt((r1 + r2) / 2, mid).split(" ");
				svg(g, "text", { x, y, class: "ed-seg-label" }).textContent = seg.label.slice(0, 3);
			}
		});

		for (const ny of ring.newYears) {
			const a = angle(ny);
			svg(g, "path", { d: `M ${pt(r1 - 0.8, a)} L ${pt(r2 + 0.8, a)}`, class: "ed-newyear" });
		}

		// Holiday dots sit above every segment, so they draw after the rings.
		const mine: { offset: number; labels: string[] }[] = [];
		const mid = (r1 + r2) / 2;
		for (let i = 0; i < win.days; i++) {
			const iso = win.iso[i];
			const hits = ctx.holidaysFor(Number(iso.slice(0, 4))).get(iso.slice(5));
			if (!hits) continue;
			const own = hits.filter((h) => h.source === key || (h.source === "personal" && key === "gregorian"));
			if (own.length) mine.push({ offset: i, labels: own.map((h) => h.label) });
		}
		feasts.set(key, mine);
		dotLayers.push(() => {
			if (!ctx.feastDots) return;
			for (const f of mine) {
				const [cx, cy] = pt(mid, angle(f.offset + 0.5)).split(" ");
				const dot = svg(g, "g", { class: "ed-feast", "data-id": `${key}:${f.offset}` });
				if (f.offset < win.today) dot.classList.add("is-past");
				svg(dot, "circle", { cx, cy, r: idx === 0 ? 2.1 : 1.7, class: "ed-feast-dot" });
				// A generous invisible target: the dot itself would defeat a thumb.
				svg(dot, "circle", { cx, cy, r: 5.5, class: "ed-feast-hit" });
				dot.addEventListener("mouseenter", () => hubFeast(key, f.offset, f.labels));
				dot.addEventListener("mouseleave", () => restHub());
				dot.addEventListener("click", (e) => {
					e.stopPropagation();
					pickFeast(key, f);
				});
			}
		});
	});
	for (const draw of dotLayers) draw();

	// Season knobs: where the sun crosses 0°, 90°, 180°, 270° of longitude.
	// Read from the sky itself, so each lands on its true date every year.
	if (ctx.seasons !== "off") {
		const TURNS = ["March equinox", "June solstice", "September equinox", "December solstice"];
		const [y0, m0, d0] = win.iso[0].split("-").map(Number);
		const t0 = Date.UTC(y0, m0 - 1, d0);
		const isoAt = (i: number): string => new Date(t0 + i * 86400000).toISOString().slice(0, 10);
		const quarter = (i: number): number | null => {
			const [yy, mm, dd] = isoAt(i).split("-").map(Number);
			const jd = jdAtNoon(yy, mm, dd);
			// Sampled at the day's end (UTC), so a crossing belongs to the day it falls in.
			return jd === null ? null : Math.floor((((solarLongitudeAt(jd + 0.5) % 360) + 360) % 360) / 90);
		};
		// The window holds 365 days, so the turn opposite today can fall a day
		// past either edge. Look a few days beyond and seat it at the edge.
		const EDGE = 4;
		// A crossing inside the window always wins over one seated at an edge,
		// so the knob opposite today names the coming turn, not the past one.
		const found = new Map<number, number>();
		let last = quarter(-EDGE - 1);
		for (let r = -EDGE; r < win.days + EDGE; r++) {
			const qq = quarter(r);
			if (qq === null) continue;
			if (last !== null && qq !== last) {
				const inside = r >= 0 && r < win.days;
				const had = found.get(qq);
				const hadInside = had !== undefined && had >= 0 && had < win.days;
				if (had === undefined || (inside && !hadInside)) found.set(qq, r);
			}
			last = qq;
		}
		for (const [q, raw] of found) {
			if (ctx.seasons === "four" || q % 2 === 0) {
				const i = Math.min(win.days - 1, Math.max(0, raw));
				const when = isoAt(raw);
				const a = raw === i ? angle(i + 0.5) : 180;
				const knob = svg(root, "g", { class: `ed-knob is-turn-${q}` });
				svg(knob, "path", { class: "ed-knob-line", d: `M ${pt(DIAL_HUB + 4, a)} L ${pt(DIAL_OUTER + 1, a)}` });
				const [cx, cy] = pt(DIAL_OUTER + 5, a).split(" ").map(Number);
				svg(knob, "circle", { class: "ed-knob-plate", cx, cy, r: 6.4 });
				if (q % 2 === 1) {
					// Solstice: a small sun.
					let rays = "";
					for (let k = 0; k < 8; k++) {
						const t = (k * Math.PI) / 4;
						rays += `M ${(cx + 3.6 * Math.cos(t)).toFixed(2)} ${(cy + 3.6 * Math.sin(t)).toFixed(2)} L ${(cx + 5.4 * Math.cos(t)).toFixed(2)} ${(cy + 5.4 * Math.sin(t)).toFixed(2)} `;
					}
					svg(knob, "path", { class: "ed-knob-rays", d: rays });
					svg(knob, "circle", { class: "ed-knob-sun", cx, cy, r: 2.4 });
				} else {
					// Equinox: a disc half light, half dark.
					svg(knob, "circle", { class: "ed-knob-disc", cx, cy, r: 4.2 });
					svg(knob, "path", {
						class: "ed-knob-half",
						d: `M ${cx} ${cy - 4.2} A 4.2 4.2 0 0 1 ${cx} ${cy + 4.2} Z`
					});
				}
				svg(knob, "circle", { class: "ed-knob-hit", cx, cy, r: 9 });
				svg(knob, "title").textContent = `${TURNS[q]} · ${shortDate(when)}`;
				const at = raw;
				knob.addEventListener("click", (e) => {
					e.preventDefault();
					e.stopPropagation();
					lock(`turn:${at}`, ctx.leadKey, knob, a, () => hubCal(ctx.leadKey), (d) => {
						d.createDiv({ cls: "ed-detail-kicker", text: "Turn of the year" });
						d.createDiv({ cls: ["ed-detail-title", "is-feast"], text: TURNS[q] });
						d.createDiv({ cls: "ed-detail-line", text: longDate(when) });
						d.createDiv({
							cls: "ed-detail-status",
							text: rel(at - win.today).replace(/^./, (c) => c.toUpperCase())
						});
						const go = d.createEl("button", { cls: "ed-detail-action", text: "Show in the year view" });
						go.addEventListener("click", (ev) => {
							ev.preventDefault();
							ev.stopPropagation();
							ctx.openWheel(when);
						});
					});
				});
			}
		}
	}

	// The index: a fixed hand at twelve o'clock. The year turns under it.
	svg(root, "path", { d: `M 0 ${-DIAL_HUB + 4} L 0 ${-DIAL_OUTER - 5}`, class: "ed-hand" });
	svg(root, "path", { d: `M -4.5 ${-DIAL_OUTER - 8} L 4.5 ${-DIAL_OUTER - 8} L 0 ${-DIAL_OUTER - 1} Z`, class: "ed-hand-tip" });
	// Hub and marker ride above the rings.
	root.appendChild(marker);
	root.appendChild(hubLayer);

	// --- Readout rows ---------------------------------------------------------
	for (const key of others(ctx.leadKey)) {
		const cal = ctx.data[key];
		if (!cal) continue;
		const row = ledgerRow(list, ctx, key, cal, true, () => {
			const now = nowSeg.get(key);
			if (now) pickSeg(key, now.seg, now.el);
		});
		rows.set(key, row);
		row.addEventListener("mouseenter", () => hubCal(key));
		row.addEventListener("focus", () => hubCal(key));
	}
	list.addEventListener("mouseleave", () => restHub());
	if (ctx.sideExtra) side.appendChild(ctx.sideExtra);

	for (const [key, g] of groups) {
		g.addEventListener("mouseenter", () => {
			if (!locked) hubCal(key);
		});
	}
	root.addEventListener("mouseleave", () => restHub());
	root.addEventListener("click", (e) => {
		e.stopPropagation();
		if (locked) unlock();
	});
	restHub();
}

/* ==========================================================================
   Pie
   ========================================================================== */

const PIE_OUTER = 194;
const PIE_RIM = 7;
const PIE_HUB = 64;

export function renderPie(ctx: StageCtx): void {
	const wrap = ctx.host.createDiv({ cls: "ed-pie-wrap" });
	const figure = wrap.createDiv({ cls: "ed-pie" });
	const side = wrap.createDiv({ cls: "ed-pie-side" });

	const keys = others(ctx.leadKey);
	const step = 360 / keys.length;
	const root = svg(figure, "svg", { viewBox: "-200 -200 400 400", class: "ed-pie-svg" });

	const slices = new Map<CalendarKey, SVGGElement>();

	const detail = (key: CalendarKey) => {
		const cal = ctx.data[key];
		const info = CALENDAR_INFO[key];
		if (!cal || !info) return;
		side.empty();
		side.setCssProps({ "--c": ctx.accent(key) });
		side.createDiv({ cls: "ed-side-name", text: `${EMOJIS[key] ?? "📅"} ${cal.name}` });
		side.createDiv({ cls: "ed-side-date", text: cal.date || "—" });
		side.createDiv({ cls: "ed-side-month", text: `${cal.month} · ${cal.year}` });
		if (cal.holiday) side.createDiv({ cls: "ed-side-feast", text: cal.holiday });
		side.createDiv({ cls: "ed-side-era", text: `${info.abbrev} — ${info.longName}` });
		side.createDiv({ cls: "ed-side-mythos", text: info.mythos });
		for (const [k, g] of slices) g.classList.toggle("is-hot", k === key);
	};

	keys.forEach((key, i) => {
		const cal = ctx.data[key];
		if (!cal) return;
		const a0 = i * step - step / 2 + 0.9;
		const a1 = (i + 1) * step - step / 2 - 0.9;
		const g = svg(root, "g", { class: "ed-slice", "data-calendar": key, tabindex: 0, role: "button" });
		g.style.setProperty("--c", ctx.accent(key));
		svg(g, "title").textContent = `${cal.name}: ${cal.date} ${cal.month}, ${cal.year}${cal.holiday ? ` — ${cal.holiday}` : ""}`;
		slices.set(key, g);

		svg(g, "path", { d: sector(PIE_HUB, PIE_OUTER - PIE_RIM - 1.5, a0, a1), class: "ed-slice-body" });
		svg(g, "path", { d: sector(PIE_OUTER - PIE_RIM, PIE_OUTER, a0, a1), class: "ed-slice-rim" });
		if (cal.holiday) g.classList.add("has-holiday");

		// Text stays upright; it sits where the wedge runs widest.
		const mid = (a0 + a1) / 2;
		const [cx, cy] = pt(133, mid).split(" ").map(Number);
		const glyph = svg(g, "text", { x: cx, y: cy - 19, class: "ed-slice-glyph" });
		glyph.textContent = EMOJIS[key] ?? "📅";
		const date = svg(g, "text", { x: cx, y: cy + 3, class: "ed-slice-date" });
		date.textContent = cal.date || "—";
		if ((cal.date || "").length > 4) date.classList.add("is-long");
		const month = svg(g, "text", { x: cx, y: cy + 17, class: "ed-slice-month" });
		month.textContent = monthLabel(key, cal.month);

		const go = () => detail(key);
		g.addEventListener("click", (e) => {
			e.stopPropagation();
			go();
		});
		g.addEventListener("keydown", (e: KeyboardEvent) => {
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				go();
			}
		});
	});

	// Hub: the moon, since the eleven dates already ring it.
	const hub = svg(root, "g", { class: "ed-hub" });
	svg(hub, "circle", { r: PIE_HUB - 5, class: "ed-hub-disc" });
	if (ctx.moon) {
		const moon = ctx.moon;
		hub.classList.add("is-button");
		hub.setAttribute("role", "button");
		hub.setAttribute("tabindex", "0");
		svg(hub, "title").textContent = `${moon.name}, ${moon.pct}% illuminated — show the lunar cycle`;
		svg(hub, "text", { y: -9, class: "ed-hub-moon" }).textContent = moon.emoji;
		svg(hub, "text", { y: 34, class: "ed-hub-month" }).textContent = `${moon.pct}% lit`;
		hub.addEventListener("click", (e) => {
			e.stopPropagation();
			moon.open();
		});
	} else {
		const lead = ctx.data[ctx.leadKey];
		svg(hub, "text", { y: 4, class: "ed-hub-date" }).textContent = lead?.date ?? "";
		svg(hub, "text", { y: 22, class: "ed-hub-month" }).textContent = lead ? monthLabel(ctx.leadKey, lead.month) : "";
	}

	detail(keys.find((k) => ctx.data[k]?.holiday) ?? keys[0]);
}
