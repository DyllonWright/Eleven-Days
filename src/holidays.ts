/* A whole year of holidays, for the Wheel of the Year panel.
 *
 * Two sources, kept deliberately apart:
 *
 *   Built-ins  — the eleven calendars each carry their own feasts, computed by
 *                the engine one day at a time. A full-year sweep costs ~13 ms,
 *                and depends on NOTHING but the year, so it caches forever.
 *   Personal   — the user's own annual events, read straight from settings.
 *
 * The engine joins personal labels into the Gregorian card's holiday string, so
 * sweeping with an EMPTY personal map is what keeps the two sources separable
 * here — otherwise a personal event would show up twice, once tagged Gregorian.
 *
 * The persisted shape of `holidays` stays `Record<string, string[]>`. Widening
 * it to carry emoji would reach the engine, which does
 * `customHolidays[MM_DD].join(" / ")` — objects would render as
 * "[object Object]" on every card. Emoji therefore live in a parallel map keyed
 * "MM-DD|label", which no calendar math ever sees. */

import { sweepYear } from "./yearmap";
import { traditionalFeasts } from "./feasts";
import { CALENDAR_INFO } from "./calendars";
import type { CalendarKey } from "./engine";
import { EMOJIS } from "./calendars";
import type { ElevenDaysSettings } from "./settings";

/** What a personal event shows when the user has not picked something else. */
export const DEFAULT_PERSONAL_EMOJI = "✨";

/** Source of a holiday: one of the eleven systems, or the user's own list. */
export type HolidaySource = CalendarKey | "personal";

export interface HolidayHit {
	source: HolidaySource;
	/** "Chinese", "Thelemic", … or "Yours". */
	sourceName: string;
	label: string;
	emoji: string;
	/** "traditional" for an observance from the researched table; absent for
	 *  the engine's original list and for personal events. */
	origin?: "traditional";
}

/** Whether holidays from one source show at all. The master switch outranks
 * everything; a calendar with no entry of its own counts as on. */
export function showsHolidays(settings: ElevenDaysSettings, source: HolidaySource): boolean {
	if (settings.holidaysEnabled === false) return false;
	if (source === "personal") return settings.personalHolidaysEnabled !== false;
	return settings.holidayCalendars?.[source] !== false;
}

/** Whether the chosen holiday set includes this one: the engine's original
 * list, the researched traditional observances, or both. */
export function showsOrigin(settings: ElevenDaysSettings, hit: { origin?: "traditional" }): boolean {
	const set = settings.holidaySet ?? "all";
	if (set === "all") return true;
	return set === "traditional" ? hit.origin === "traditional" : hit.origin !== "traditional";
}

/** Stable key for the emoji side-map. Labels are unique per date by
 * construction — the add paths refuse duplicates within a day. */
export const emojiKey = (mmdd: string, label: string): string => `${mmdd}|${label}`;

export function personalEmoji(settings: ElevenDaysSettings, mmdd: string, label: string): string {
	return settings.holidayEmoji?.[emojiKey(mmdd, label)] || DEFAULT_PERSONAL_EMOJI;
}

export const pad2 = (n: number): string => String(n).padStart(2, "0");

export const daysInMonth = (year: number, month: number): number =>
	[31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/* --------------------------------------------------------------------------
   Built-in sweep — pure function of the year, so the cache never goes stale.
   -------------------------------------------------------------------------- */

const builtInCache = new Map<number, Map<string, HolidayHit[]>>();

/** Every built-in holiday in a year, keyed "MM-DD". */
export function builtInHolidays(year: number): Map<string, HolidayHit[]> {
	const cached = builtInCache.get(year);
	if (cached) return cached;

	const out = new Map<string, HolidayHit[]>();
	// The sweep itself lives in yearmap.ts, shared with the dial's rings, so a
	// block that shows both pays for one pass over the year, not two.
	const rows = sweepYear(year);
	let i = 0;
	for (let month = 1; month <= 12; month++) {
		for (let day = 1; day <= daysInMonth(year, month); day++, i++) {
			const mmdd = `${pad2(month)}-${pad2(day)}`;
			const data = rows[i];
			if (!data) continue;
			const hits: HolidayHit[] = [];
			for (const key of Object.keys(data) as CalendarKey[]) {
				const entry = data[key];
				if (!entry?.holiday) continue;
				hits.push({
					source: key,
					sourceName: entry.name,
					label: entry.holiday,
					emoji: EMOJIS[key] ?? "📅"
				});
			}
			if (hits.length) out.set(mmdd, hits);
		}
	}

	// The researched observances join the same map, tagged so a setting can
	// tell the two lists apart.
	for (const [mmdd, feasts] of traditionalFeasts(year)) {
		const hits = out.get(mmdd) ?? [];
		for (const f of feasts) {
			hits.push({
				source: f.cal,
				sourceName: rows.find((r) => r?.[f.cal])?.[f.cal]?.name ?? CALENDAR_INFO[f.cal]?.longName ?? f.cal,
				label: f.label,
				emoji: EMOJIS[f.cal] ?? "📅",
				origin: "traditional"
			});
		}
		out.set(mmdd, hits);
	}

	// One year of cards is ~50 entries; a handful of years costs nothing. Keep
	// the map small anyway so a note that scrubs through decades cannot grow it
	// without bound.
	if (builtInCache.size > 8) builtInCache.clear();
	builtInCache.set(year, out);
	return out;
}

/* --------------------------------------------------------------------------
   Merge
   -------------------------------------------------------------------------- */

/** Built-ins for the year plus the user's own events, keyed "MM-DD".
 *
 * Personal events sort first so a day that carries both leads with the user's
 * own — their events matter more to them than Mayan Reed does. */
const mergedCache = new Map<number, Map<string, HolidayHit[]>>();

/** Drop the merged-holiday cache. Called whenever settings save or blocks
 * repaint, the only moments the answer can change. */
export function clearHolidayCache(): void {
	mergedCache.clear();
}

/** One year's holidays after every switch has had its say. A dial render asks
 * for this thousands of times, so the answer stays cached until settings move.
 * Treat the returned map as read-only. */
export function yearHolidays(
	year: number,
	settings: ElevenDaysSettings
): Map<string, HolidayHit[]> {
	const hit = mergedCache.get(year);
	if (hit) return hit;
	const out = mergeYearHolidays(year, settings);
	if (mergedCache.size > 8) mergedCache.clear();
	mergedCache.set(year, out);
	return out;
}

function mergeYearHolidays(
	year: number,
	settings: ElevenDaysSettings
): Map<string, HolidayHit[]> {
	const builtIn = builtInHolidays(year);
	const merged = new Map<string, HolidayHit[]>();
	if (settings.holidaysEnabled === false) return merged;
	for (const [mmdd, hits] of builtIn) {
		const shown = hits.filter((h) => showsHolidays(settings, h.source) && showsOrigin(settings, h));
		if (shown.length) merged.set(mmdd, shown);
	}
	if (!showsHolidays(settings, "personal")) return merged;

	for (const [mmdd, labels] of Object.entries(settings.holidays ?? {})) {
		if (!Array.isArray(labels) || !labels.length) continue;
		const personal: HolidayHit[] = labels
			.filter((l): l is string => typeof l === "string" && l.trim() !== "")
			.map((label) => ({
				source: "personal" as const,
				sourceName: "Yours",
				label,
				emoji: personalEmoji(settings, mmdd, label)
			}));
		if (!personal.length) continue;
		// Feb 29 only exists in a leap year; a personal event there simply does
		// not land on the wheel for a common year, which beats silently
		// rolling it onto March 1.
		merged.set(mmdd, [...personal, ...(merged.get(mmdd) ?? [])]);
	}
	return merged;
}

/** Emoji shown in a wheel cell: the single one when a day carries one holiday,
 * both when it carries two, an ellipsis past that — the way a phone collapses a
 * crowded folder. */
export function cellGlyphs(hits: HolidayHit[]): { glyphs: string[]; overflow: boolean } {
	if (hits.length > 2) return { glyphs: [], overflow: true };
	return { glyphs: hits.map((h) => h.emoji), overflow: false };
}

/* --------------------------------------------------------------------------
   Looking ahead
   -------------------------------------------------------------------------- */

export interface UpcomingDay {
	/** Days from the reference date; always at least 1. */
	inDays: number;
	year: number;
	mmdd: string;
	hits: HolidayHit[];
}

/** The next marked days after `dateStr`, nearest first. A label that repeats
 * on a short cycle (one Mayan feast lands every twenty days) appears once, at
 * its nearest occurrence, so it cannot crowd out everything else. */
export function upcomingHolidays(
	dateStr: string,
	settings: ElevenDaysSettings,
	limit: number,
	horizon = 120
): UpcomingDay[] {
	const [y, m, d] = dateStr.split("-").map(Number);
	const t0 = Date.UTC(y, m - 1, d);
	const out: UpcomingDay[] = [];
	const seen = new Set<string>();
	for (let i = 1; i <= horizon && out.length < limit; i++) {
		const dt = new Date(t0 + i * 86400000);
		const year = dt.getUTCFullYear();
		const mmdd = `${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
		// A festival that runs several days counts once: its later days
		// ("· day 3 of 8") would otherwise fill the whole list.
		const fresh = (yearHolidays(year, settings).get(mmdd) ?? []).filter(
			(h) => !seen.has(h.label) && !/ · day (?:[2-9]|\d\d) of \d+$/.test(h.label)
		);
		if (!fresh.length) continue;
		for (const h of fresh) seen.add(h.label);
		out.push({ inDays: i, year, mmdd, hits: fresh });
	}
	return out;
}
