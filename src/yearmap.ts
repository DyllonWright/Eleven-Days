/* The shape of a year, as each of the eleven systems cuts it.
 *
 * The dial layout draws one ring per calendar, each ring split wherever that
 * calendar turns a month. Nothing here knows any calendar's rules: it asks the
 * engine about every day in a window and records where the answers change. A
 * system with thirteen months yields thirteen segments, one with five seasons
 * yields five, and a new calendar added to the engine would simply appear.
 *
 * One Gregorian year of engine calls costs ~13 ms, and depends on nothing but
 * the year, so the sweep caches and the holiday table shares it. */

import buildCalendars from "./engine";
import type { CalendarData, CalendarKey } from "./engine";

const DAY_MS = 86400000;

const sweepCache = new Map<number, (CalendarData | null)[]>();

const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const pad2 = (n: number): string => String(n).padStart(2, "0");

/** Every day of a Gregorian year through the engine, index 0 = January 1.
 * Built with an EMPTY personal map, so nothing of the user's mixes in. */
export function sweepYear(year: number): (CalendarData | null)[] {
	const cached = sweepCache.get(year);
	if (cached) return cached;
	const n = isLeap(year) ? 366 : 365;
	const out: (CalendarData | null)[] = [];
	const t0 = Date.UTC(year, 0, 1);
	for (let i = 0; i < n; i++) {
		const d = new Date(t0 + i * DAY_MS);
		const iso = `${year}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
		try {
			out.push(buildCalendars(iso, {}));
		} catch (e) {
			console.error("Eleven Days: year sweep failed on", iso, e);
			out.push(null);
		}
	}
	// A note that scrubs through decades must not grow this without bound.
	if (sweepCache.size > 6) sweepCache.clear();
	sweepCache.set(year, out);
	return out;
}

/** One month (or season, or sign) of one calendar, as day offsets into the
 * window: `start` inclusive, `end` exclusive. */
export interface Segment {
	label: string;
	start: number;
	end: number;
}

export interface Ring {
	key: CalendarKey;
	segments: Segment[];
	/** Offsets where this calendar's year turns. */
	newYears: number[];
}

export interface RingWindow {
	/** Days in the window. */
	days: number;
	/** Offset of the reference date; it sits dead centre. */
	today: number;
	/** ISO date per offset. */
	iso: string[];
	/** The engine's answer per offset, for reading any day in the window. */
	rows: (CalendarData | null)[];
	rings: Partial<Record<CalendarKey, Ring>>;
}

/** The Mayan card writes its Haab' day into the month string ("6 Kankin") and
 * the Thelemic one prefixes a sun glyph; strip both so a month reads as a name. */
export function monthLabel(key: CalendarKey, month: string): string {
	if (key === "mayan") return month.replace(/^\d+\s+/, "");
	if (key === "thelemic") return month.replace(/^☉ in /, "");
	if (key === "chinese") return month.replace(/\s*\(.*\)$/, "");
	return month;
}

/** What marks a new year. Most systems print a year that changes once; the
 * Mayan card prints the Long Count, which changes daily, so its Haab' year
 * turns where the month Pop begins. */
function yearToken(key: CalendarKey, year: string, month: string): string {
	return key === "mayan" ? (monthLabel(key, month) === "Pop" ? "pop" : "rest") : year;
}

const HALF = 182;
let windowCache: { iso: string; win: RingWindow } | null = null;

/** A 365-day window centred on `dateStr`: half a year of past to one side,
 * half a year to come on the other, cut into each calendar's months. */
export function ringWindow(dateStr: string, keys: CalendarKey[]): RingWindow {
	if (windowCache && windowCache.iso === dateStr) return windowCache.win;

	const [y, m, d] = dateStr.split("-").map(Number);
	const t0 = Date.UTC(y, m - 1, d) - HALF * DAY_MS;
	const days = HALF * 2 + 1;
	const iso: string[] = [];
	const rows: (CalendarData | null)[] = [];
	for (let i = 0; i < days; i++) {
		const dt = new Date(t0 + i * DAY_MS);
		const yy = dt.getUTCFullYear();
		const doy = Math.round((dt.getTime() - Date.UTC(yy, 0, 1)) / DAY_MS);
		iso.push(`${yy}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`);
		rows.push(sweepYear(yy)[doy] ?? null);
	}

	const rings: Partial<Record<CalendarKey, Ring>> = {};
	for (const key of keys) {
		const segments: Segment[] = [];
		const newYears: number[] = [];
		let prevYear: string | null = null;
		for (let i = 0; i < days; i++) {
			const entry = rows[i]?.[key];
			const label = entry ? monthLabel(key, entry.month) : "—";
			const last = segments[segments.length - 1];
			if (last && last.label === label) last.end = i + 1;
			else segments.push({ label, start: i, end: i + 1 });

			const token = entry ? yearToken(key, entry.year, entry.month) : null;
			if (token !== null && prevYear !== null && token !== prevYear) {
				// The Mayan token flips twice a year (into Pop, out of it); only
				// the first counts as a new year.
				if (key !== "mayan" || token === "pop") newYears.push(i);
			}
			if (token !== null) prevYear = token;
		}
		rings[key] = { key, segments, newYears };
	}

	const win: RingWindow = { days, today: HALF, iso, rows, rings };
	windowCache = { iso: dateStr, win };
	return win;
}

/* --------------------------------------------------------------------------
   One calendar's own year
   -------------------------------------------------------------------------- */

export interface YearDay {
	iso: string;
	/** The calendar's own day label for this date ("25", "13th day", "8 Reed"). */
	date: string;
}

export interface YearMonth {
	label: string;
	days: YearDay[];
}

export interface CalendarYear {
	key: CalendarKey;
	/** The year as the calendar prints it on the reference date. */
	yearLabel: string;
	months: YearMonth[];
	/** Longest month, in days: the grid's column count. */
	width: number;
	first: string;
	last: string;
}

const yearCache = new Map<string, CalendarYear>();

/** The whole of the calendar year that contains `dateStr`, cut into that
 * calendar's own months. A Discordian year comes back as five seasons of 73,
 * a Haab' year as eighteen months of 20 and a Wayeb' of 5.
 *
 * Found by walking outward from the date until the printed year changes, so
 * it needs no knowledge of any calendar's rules. Three Gregorian years of
 * sweep cover every system here; the longest year (a Hebrew leap year) runs
 * 385 days. */
export function calendarYear(dateStr: string, key: CalendarKey): CalendarYear | null {
	const cacheKey = `${key}|${dateStr}`;
	const hit = yearCache.get(cacheKey);
	if (hit) return hit;

	const [y, m, d] = dateStr.split("-").map(Number);
	const isoList: string[] = [];
	const rows: (CalendarData | null)[] = [];
	for (const yy of [y - 1, y, y + 1]) {
		const sweep = sweepYear(yy);
		const t0 = Date.UTC(yy, 0, 1);
		for (let i = 0; i < sweep.length; i++) {
			const dt = new Date(t0 + i * DAY_MS);
			isoList.push(`${yy}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`);
			rows.push(sweep[i]);
		}
	}
	const at = isoList.indexOf(`${y}-${pad2(m)}-${pad2(d)}`);
	if (at < 0) return null;

	const token = (i: number): string | null => {
		const e = rows[i]?.[key];
		return e ? yearToken(key, e.year, e.month) : null;
	};
	// A new year starts where the token changes; for the Haab' that means the
	// step INTO Pop, not the step out of it.
	const startsYear = (i: number): boolean => {
		if (i <= 0) return false;
		const a = token(i - 1);
		const b = token(i);
		if (a === null || b === null || a === b) return false;
		return key !== "mayan" || b === "pop";
	};

	let start = at;
	while (start > 0 && !startsYear(start) && at - start < 420) start--;
	let end = at + 1;
	while (end < rows.length && !startsYear(end) && end - at < 420) end++;

	const months: YearMonth[] = [];
	for (let i = start; i < end; i++) {
		const e = rows[i]?.[key];
		if (!e) continue;
		const label = monthLabel(key, e.month);
		// An intercalary day can split a season in two (St. Tib's Day inside
		// Chaos); the second half rejoins its own row.
		let row = months[months.length - 1];
		if (!row || row.label !== label) {
			row = months.find((mm) => mm.label === label) ?? undefined as unknown as YearMonth;
			if (!row) {
				row = { label, days: [] };
				months.push(row);
			}
		}
		const day = key === "mayan" ? e.month.replace(/\s.*$/, "") : e.date;
		row.days.push({ iso: isoList[i], date: day });
	}
	if (!months.length) return null;

	const out: CalendarYear = {
		key,
		yearLabel: rows[at]?.[key]?.year ?? "",
		months,
		width: Math.max(...months.map((mm) => mm.days.length)),
		first: isoList[start],
		last: isoList[end - 1]
	};
	if (yearCache.size > 24) yearCache.clear();
	yearCache.set(cacheKey, out);
	return out;
}
