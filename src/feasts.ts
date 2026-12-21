/* Traditional observances, drawn from the research reports under research/.
 *
 * The engine's own holiday strings stay untouched (mostly Robert Anton
 * Wilson's list). This table adds the feasts each tradition itself keeps,
 * keyed the way that tradition keys them: by its own month and day, by a
 * Gregorian date, by an offset from Easter, or by the sun's longitude.
 *
 * Nothing here computes a calendar. A native rule fires on whatever day the
 * engine already prints that month and day, so the two can never disagree.
 *
 * Left out on purpose (2026-12-21):
 *   - rows a report marked UNVERIFIED;
 *   - observances that move by rules this table cannot state simply
 *     (Yom HaShoah, the Fast of Esther, Al-Quds Day);
 *   - the Poundian calendar, whose month names in the report disagree with
 *     the engine's, pending the owner's call;
 *   - the Illuminati calendar beyond Maybe Day: the report found no feast
 *     table particular to it.
 * The Islamic rows follow the engine's arithmetic calendar; a sighted-moon
 * calendar can land a day to either side. */

import type { CalendarKey } from "./engine";
import { jdAtNoon, solarLongitudeAt } from "./astro";
import { monthLabel, sweepYear } from "./yearmap";

export interface Feast {
	cal: CalendarKey;
	label: string;
}

type Rule =
	/** The calendar's own month and day. `span` marks that many days running. */
	| { cal: CalendarKey; month: string | string[]; day: number | "first" | "last"; name: string; span?: number; shiftSat?: boolean }
	/** A fixed Gregorian month-day, credited to `cal`. */
	| { cal: CalendarKey; md: string; name: string }
	/** Days from Western Easter (`e`) or Orthodox Pascha (`oe`). */
	| { cal: CalendarKey; e?: number; oe?: number; name: string }
	/** The day the sun reaches this ecliptic longitude, in the civil day of a
	 *  zone `tz` hours east of Greenwich (China keeps its solar terms at +8). */
	| { cal: CalendarKey; lon: number; name: string; tz?: number };

const RULES: Rule[] = [
	// --- Gregorian: the turns of the solar year --------------------------------
	{ cal: "gregorian", lon: 0, name: "March equinox · Ostara" },
	{ cal: "gregorian", lon: 90, name: "June solstice · Litha" },
	{ cal: "gregorian", lon: 180, name: "September equinox · Mabon" },
	{ cal: "gregorian", lon: 270, name: "December solstice · Yule" },
	{ cal: "gregorian", md: "02-01", name: "Imbolc · St. Brigid's Day" },
	{ cal: "gregorian", md: "05-01", name: "Beltane · May Day" },
	{ cal: "gregorian", md: "08-01", name: "Lughnasadh · Lammas" },
	{ cal: "gregorian", md: "10-31", name: "Samhain · Halloween" },
	// --- Gregorian: fixed feasts ----------------------------------------------
	{ cal: "gregorian", md: "01-01", name: "New Year's Day" },
	{ cal: "gregorian", md: "01-06", name: "Epiphany" },
	{ cal: "gregorian", md: "01-07", name: "Orthodox Christmas (Old Calendar)" },
	{ cal: "gregorian", md: "02-02", name: "Candlemas" },
	{ cal: "gregorian", md: "03-25", name: "Annunciation" },
	{ cal: "gregorian", md: "11-01", name: "All Saints' Day" },
	{ cal: "gregorian", md: "11-02", name: "All Souls' Day" },
	// --- Gregorian: feasts that move with Easter -------------------------------
	{ cal: "gregorian", e: -46, name: "Ash Wednesday" },
	{ cal: "gregorian", e: -7, name: "Palm Sunday" },
	{ cal: "gregorian", e: -2, name: "Good Friday" },
	{ cal: "gregorian", e: 0, name: "Easter Sunday" },
	{ cal: "gregorian", e: 39, name: "Ascension Day" },
	{ cal: "gregorian", e: 49, name: "Pentecost" },
	{ cal: "gregorian", oe: 0, name: "Orthodox Pascha" },

	// --- Hebrew ----------------------------------------------------------------
	{ cal: "hebrew", month: "Tishri", day: 1, name: "Rosh Hashanah", span: 2 },
	{ cal: "hebrew", month: "Tishri", day: 10, name: "Yom Kippur" },
	{ cal: "hebrew", month: "Tishri", day: 15, name: "Sukkot", span: 7 },
	{ cal: "hebrew", month: "Tishri", day: 22, name: "Shemini Atzeret" },
	{ cal: "hebrew", month: "Tishri", day: 23, name: "Simchat Torah (diaspora)" },
	{ cal: "hebrew", month: "Kislev", day: 25, name: "Hanukkah", span: 8 },
	{ cal: "hebrew", month: "Tevet", day: 10, name: "Fast of the Tenth of Tevet" },
	{ cal: "hebrew", month: "Shevat", day: 15, name: "Tu BiShvat" },
	{ cal: "hebrew", month: "Adar I", day: 14, name: "Purim Katan" },
	{ cal: "hebrew", month: ["Adar", "Adar II"], day: 14, name: "Purim" },
	{ cal: "hebrew", month: ["Adar", "Adar II"], day: 15, name: "Shushan Purim" },
	{ cal: "hebrew", month: "Nisan", day: 15, name: "Pesach", span: 7 },
	{ cal: "hebrew", month: "Nisan", day: 22, name: "Pesach, eighth day (diaspora)" },
	{ cal: "hebrew", month: "Iyar", day: 18, name: "Lag BaOmer" },
	{ cal: "hebrew", month: "Iyar", day: 28, name: "Yom Yerushalayim" },
	{ cal: "hebrew", month: "Sivan", day: 6, name: "Shavuot" },
	{ cal: "hebrew", month: "Sivan", day: 7, name: "Shavuot, second day (diaspora)" },
	// Kept on the tenth when the ninth falls on Shabbat.
	{ cal: "hebrew", month: "Av", day: 9, name: "Tisha B'Av", shiftSat: true },
	{ cal: "hebrew", month: "Av", day: 15, name: "Tu B'Av" },

	// --- Islamic ---------------------------------------------------------------
	{ cal: "islamic", month: "Muharram", day: 1, name: "Islamic New Year" },
	{ cal: "islamic", month: "Muharram", day: 10, name: "Ashura" },
	{ cal: "islamic", month: "Safar", day: 20, name: "Arba'een" },
	{ cal: "islamic", month: "Rabi' al-Awwal", day: 12, name: "Mawlid al-Nabi" },
	{ cal: "islamic", month: "Rajab", day: 27, name: "Isra and Mi'raj" },
	{ cal: "islamic", month: "Sha'ban", day: 15, name: "Mid-Sha'ban" },
	{ cal: "islamic", month: "Ramadan", day: 1, name: "Ramadan begins" },
	{ cal: "islamic", month: "Ramadan", day: 27, name: "Laylat al-Qadr (27th night)" },
	{ cal: "islamic", month: "Shawwal", day: 1, name: "Eid al-Fitr" },
	{ cal: "islamic", month: "Dhu al-Hijjah", day: 9, name: "Day of Arafah" },
	{ cal: "islamic", month: "Dhu al-Hijjah", day: 10, name: "Eid al-Adha" },
	{ cal: "islamic", month: "Dhu al-Hijjah", day: 18, name: "Eid al-Ghadir" },

	// --- Chinese ---------------------------------------------------------------
	{ cal: "chinese", month: "1st Month", day: 1, name: "Spring Festival · Lunar New Year" },
	{ cal: "chinese", month: "1st Month", day: 15, name: "Lantern Festival" },
	{ cal: "chinese", month: "3rd Month", day: 3, name: "Shangsi · Double Third" },
	{ cal: "chinese", lon: 15, name: "Qingming", tz: 8 },
	{ cal: "chinese", month: "5th Month", day: 5, name: "Dragon Boat Festival" },
	{ cal: "chinese", month: "7th Month", day: 7, name: "Qixi · Double Seventh" },
	{ cal: "chinese", month: "7th Month", day: 15, name: "Ghost Festival" },
	{ cal: "chinese", month: "8th Month", day: 15, name: "Mid-Autumn Festival" },
	{ cal: "chinese", month: "9th Month", day: 9, name: "Double Ninth Festival" },
	{ cal: "chinese", lon: 270, name: "Dongzhi", tz: 8 },
	{ cal: "chinese", month: "12th Month", day: 8, name: "Laba Festival" },
	{ cal: "chinese", month: "12th Month", day: "last", name: "New Year's Eve" },

	// --- Mayan (Haab') ---------------------------------------------------------
	{ cal: "mayan", month: "Pop", day: "first", name: "Haab' New Year · Seating of Pop" },
	{ cal: "mayan", month: "Uayeb", day: "first", name: "Wayeb', the five nameless days", span: 5 },

	// --- French Republican -----------------------------------------------------
	{ cal: "frenchRev", month: "Vendémiaire", day: 1, name: "Fête de la Fondation de la République" },
	{ cal: "frenchRev", month: "Ventôse", day: 30, name: "Fête de la Souveraineté du peuple" },
	{ cal: "frenchRev", month: "Germinal", day: 10, name: "Fête de la Jeunesse" },
	{ cal: "frenchRev", month: "Floréal", day: 10, name: "Fête des Époux" },
	{ cal: "frenchRev", month: "Prairial", day: 10, name: "Fête de la Reconnaissance" },
	{ cal: "frenchRev", month: "Prairial", day: 20, name: "Fête de l'Être suprême" },
	{ cal: "frenchRev", month: "Messidor", day: 10, name: "Fête de l'Agriculture" },
	{ cal: "frenchRev", month: "Thermidor", day: 9, name: "Fête de la Liberté", span: 2 },
	{ cal: "frenchRev", month: "Fructidor", day: 10, name: "Fête des Vieillards" },

	// --- 'Pataphysical: the highest-ranked feasts ------------------------------
	{ cal: "pataphysical", month: "Haha", day: 27, name: "Occultation of Alfred Jarry" },
	{ cal: "pataphysical", month: "As", day: 15, name: "Navigation of Dr. Faustroll" },
	{ cal: "pataphysical", month: "Clinamen", day: 15, name: "Invention of 'Pataphysics" },
	{ cal: "pataphysical", month: "Merdre", day: 22, name: "'Pataphysical Ontogeny" },

	// --- Thelemic --------------------------------------------------------------
	{ cal: "thelemic", lon: 0, name: "Feast for the Equinox of the Gods · Thelemic New Year" },
	{ cal: "thelemic", md: "04-08", name: "Feast for the Three Days of the Writing of the Book of the Law (first day)" },
	{ cal: "thelemic", md: "04-09", name: "Feast for the Three Days of the Writing of the Book of the Law (second day)" },
	{ cal: "thelemic", md: "04-10", name: "Feast for the Three Days of the Writing of the Book of the Law (third day)" },
	{ cal: "thelemic", md: "08-12", name: "Feast for the First Night of the Prophet and His Bride" },
	{ cal: "thelemic", md: "10-12", name: "Crowleymas" },
	{ cal: "thelemic", md: "12-01", name: "Crowley's Greater Feast" },

	// --- Illuminati ------------------------------------------------------------
	{ cal: "illuminati", md: "07-23", name: "Maybe Day" }
];

/* -------------------------------------------------------------------------- */

const DAY_MS = 86400000;
const pad2 = (n: number): string => String(n).padStart(2, "0");
const isoOf = (t: number): string => {
	const d = new Date(t);
	return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
};

/** Western Easter (Meeus/Jones/Butcher), as a UTC timestamp. */
export function westernEaster(year: number): number {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	const day = ((h + l - 7 * m + 114) % 31) + 1;
	return Date.UTC(year, month - 1, day);
}

/** Orthodox Pascha (Meeus Julian), mapped onto the Gregorian calendar. */
export function orthodoxPascha(year: number): number {
	const a = year % 4;
	const b = year % 7;
	const c = year % 19;
	const d = (19 * c + 15) % 30;
	const e = (2 * a + 4 * b - d + 34) % 7;
	const month = Math.floor((d + e + 114) / 31);
	const day = ((d + e + 114) % 31) + 1;
	// Julian to Gregorian: the gap grows by three days every four centuries.
	const gap = Math.floor(year / 100) - Math.floor(year / 400) - 2;
	return Date.UTC(year, month - 1, day) + gap * DAY_MS;
}

interface DayInfo {
	iso: string;
	/** Per calendar: month label, day number, first/last day of its month run. */
	at: Partial<Record<CalendarKey, { month: string; day: number; first: boolean; last: boolean }>>;
	weekday: number;
}

/** A calendar's day number: the leading number of its date, or of its month
 * string for the Haab' ("17 Kankin"). Days named rather than numbered (the
 * Sansculottides) come back as NaN and match only "first" / "last". */
function dayNumber(key: CalendarKey, date: string, month: string): number {
	const m = /^\s*(\d+)/.exec(key === "mayan" ? month : date);
	return m ? Number(m[1]) : NaN;
}

function describe(years: number[]): DayInfo[] {
	const days: DayInfo[] = [];
	for (const y of years) {
		const rows = sweepYear(y);
		const t0 = Date.UTC(y, 0, 1);
		for (let i = 0; i < rows.length; i++) {
			const row = rows[i];
			const info: DayInfo = { iso: isoOf(t0 + i * DAY_MS), at: {}, weekday: new Date(t0 + i * DAY_MS).getUTCDay() };
			if (row) {
				for (const key of Object.keys(row) as CalendarKey[]) {
					const e = row[key];
					if (!e) continue;
					info.at[key] = { month: monthLabel(key, e.month), day: dayNumber(key, e.date, e.month), first: false, last: false };
				}
			}
			days.push(info);
		}
	}
	for (let i = 0; i < days.length; i++) {
		for (const key of Object.keys(days[i].at) as CalendarKey[]) {
			const here = days[i].at[key]!;
			here.first = i > 0 && days[i - 1].at[key]?.month !== here.month;
			here.last = i < days.length - 1 && days[i + 1].at[key]?.month !== here.month;
		}
	}
	return days;
}

const cache = new Map<number, Map<string, Feast[]>>();

/** Every traditional observance in a Gregorian year, keyed "MM-DD". */
export function traditionalFeasts(year: number): Map<string, Feast[]> {
	const hit = cache.get(year);
	if (hit) return hit;

	// Spans can start in the old year (Hanukkah) and "last day of the month"
	// can need a look into the new one, so describe three years and keep one.
	const days = describe([year - 1, year, year + 1]);
	const start = days.findIndex((d) => d.iso === `${year}-01-01`);
	const out = new Map<string, Feast[]>();
	const put = (i: number, cal: CalendarKey, label: string) => {
		const d = days[i];
		if (!d || !d.iso.startsWith(`${year}-`)) return;
		const mmdd = d.iso.slice(5);
		const list = out.get(mmdd) ?? [];
		if (!list.some((f) => f.cal === cal && f.label === label)) list.push({ cal, label });
		out.set(mmdd, list);
	};

	// Sun longitude at each day's end (UTC): a crossing belongs to its day.
	const from = Math.max(1, start - 12);
	const to = Math.min(days.length - 1, start + 380);
	const lonTables = new Map<number, (number | null)[]>();
	const lonsFor = (tz: number): (number | null)[] => {
		let table = lonTables.get(tz);
		if (table) return table;
		table = [];
		for (let i = from - 1; i <= to; i++) {
			const [y, m, d] = days[i].iso.split("-").map(Number);
			const jd = jdAtNoon(y, m, d);
			table[i] = jd === null ? null : ((solarLongitudeAt(jd + 0.5 - tz / 24) % 360) + 360) % 360;
		}
		lonTables.set(tz, table);
		return table;
	};

	const easters = new Map<number, number>();
	const index = new Map(days.map((d, i) => [d.iso, i] as const));

	for (const rule of RULES) {
		if ("md" in rule) {
			const i = index.get(`${year}-${rule.md}`);
			if (i !== undefined) put(i, rule.cal, rule.name);
		} else if ("lon" in rule) {
			const lons = lonsFor(rule.tz ?? 0);
			for (let i = from; i <= to; i++) {
				const a = lons[i - 1];
				const b = lons[i];
				if (a === null || b === null || a === undefined || b === undefined) continue;
				// Unwrap across 360° so the March equinox (359° → 0°) registers.
				const before = (a - rule.lon + 540) % 360 - 180;
				const after = (b - rule.lon + 540) % 360 - 180;
				if (before < 0 && after >= 0 && after - before < 5) put(i, rule.cal, rule.name);
			}
		} else if ("e" in rule || "oe" in rule) {
			for (const y of [year - 1, year, year + 1]) {
				const base = rule.oe !== undefined ? orthodoxPascha(y) : (easters.get(y) ?? easters.set(y, westernEaster(y)).get(y)!);
				const i = index.get(isoOf(base + ((rule.oe ?? rule.e) as number) * DAY_MS));
				if (i !== undefined) put(i, rule.cal, rule.name);
			}
		} else if ("month" in rule) {
			const months = Array.isArray(rule.month) ? rule.month : [rule.month];
			for (let i = 0; i < days.length; i++) {
				const here = days[i].at[rule.cal];
				if (!here || !months.includes(here.month)) continue;
				const match = rule.day === "first" ? here.first : rule.day === "last" ? here.last : here.day === rule.day;
				if (!match) continue;
				const at = rule.shiftSat && days[i].weekday === 6 ? i + 1 : i;
				const span = rule.span ?? 1;
				if (span === 1) put(at, rule.cal, rule.name);
				else for (let k = 0; k < span; k++) put(at + k, rule.cal, `${rule.name} · day ${k + 1} of ${span}`);
			}
		}
	}

	if (cache.size > 8) cache.clear();
	cache.set(year, out);
	return out;
}
