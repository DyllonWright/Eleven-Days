/* Node verification suite for feasts.ts — run: npm test
 *
 * The traditional observances fire on whatever day the engine prints a
 * calendar's own month and day, so these checks pin the table to dates
 * published outside this project: each research report's "Check dates"
 * (research/*.md), which cite Hebcal, the Hong Kong Observatory, and the
 * standard computus. A wrong date here would put a feast on the wrong day
 * for every user, so both years of each report's table appear. */

import { createRequire } from "module";
import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { buildSync } from "esbuild";

const require = createRequire(import.meta.url);
const out = buildSync({ entryPoints: ["src/feasts.ts"], bundle: true, platform: "node", format: "cjs", write: false, logLevel: "error" });
const dir = mkdtempSync(join(tmpdir(), "eleven-days-feasts-"));
const bundlePath = join(dir, "feasts.cjs");
writeFileSync(bundlePath, out.outputFiles[0].text);
const { traditionalFeasts } = require(bundlePath);

let pass = 0;
let fail = 0;
function on(iso, cal, name) {
	const hits = traditionalFeasts(Number(iso.slice(0, 4))).get(iso.slice(5)) ?? [];
	const ok = hits.some((f) => f.cal === cal && f.label.startsWith(name));
	if (ok) pass++;
	else {
		fail++;
		console.error(`FAIL ${iso} ${cal}: expected "${name}", found [${hits.map((f) => `${f.cal}:${f.label}`).join("; ")}]`);
	}
}

// Gregorian report: computus check dates.
on("2026-02-18", "gregorian", "Ash Wednesday");
on("2027-02-10", "gregorian", "Ash Wednesday");
on("2026-04-05", "gregorian", "Easter Sunday");
on("2027-03-28", "gregorian", "Easter Sunday");
on("2026-04-12", "gregorian", "Orthodox Pascha");
on("2027-05-02", "gregorian", "Orthodox Pascha");
on("2026-05-24", "gregorian", "Pentecost");
on("2027-05-16", "gregorian", "Pentecost");
// Solstices and equinoxes, UTC dates.
on("2026-09-23", "gregorian", "September equinox");
on("2026-12-21", "gregorian", "December solstice");
on("2027-12-22", "gregorian", "December solstice");
on("2026-06-21", "gregorian", "June solstice");

// Hebrew report (Hebcal daytime dates).
on("2026-03-03", "hebrew", "Purim");
on("2027-03-23", "hebrew", "Purim");
on("2027-02-21", "hebrew", "Purim Katan");
on("2026-04-02", "hebrew", "Pesach · day 1 of 7");
on("2026-04-08", "hebrew", "Pesach · day 7 of 7");
on("2026-04-09", "hebrew", "Pesach, eighth day");
on("2027-04-22", "hebrew", "Pesach · day 1 of 7");
on("2026-09-12", "hebrew", "Rosh Hashanah");
on("2027-10-02", "hebrew", "Rosh Hashanah");
on("2026-09-21", "hebrew", "Yom Kippur");
on("2026-12-05", "hebrew", "Hanukkah · day 1 of 8");
on("2026-12-12", "hebrew", "Hanukkah · day 8 of 8");
// Hanukkah 5788 starts 2027-12-25 and runs into January 2028.
on("2028-01-01", "hebrew", "Hanukkah · day 8 of 8");

// Islamic report: tabular calendar, Type II civil.
on("2026-02-18", "islamic", "Ramadan begins");
on("2027-02-08", "islamic", "Ramadan begins");
on("2026-03-20", "islamic", "Eid al-Fitr");

// Chinese report (Hong Kong Observatory, UTC+8).
on("2026-02-17", "chinese", "Spring Festival");
on("2027-02-06", "chinese", "Spring Festival");
on("2026-02-16", "chinese", "New Year's Eve");
on("2026-03-03", "chinese", "Lantern Festival");
on("2027-02-20", "chinese", "Lantern Festival");
on("2026-04-05", "chinese", "Qingming");
on("2027-04-05", "chinese", "Qingming");
on("2026-06-19", "chinese", "Dragon Boat Festival");
on("2027-06-09", "chinese", "Dragon Boat Festival");
on("2026-09-25", "chinese", "Mid-Autumn Festival");
on("2027-09-15", "chinese", "Mid-Autumn Festival");
on("2026-12-22", "chinese", "Dongzhi");
on("2027-12-22", "chinese", "Dongzhi");

// Mayan report (GMT 584283).
on("2026-03-30", "mayan", "Haab' New Year");
on("2027-03-30", "mayan", "Haab' New Year");
on("2026-03-25", "mayan", "Wayeb'");
on("2026-03-29", "mayan", "Wayeb', the five nameless days · day 5 of 5");

// French Republican report.
on("2026-09-23", "frenchRev", "Fête de la Fondation de la République");
on("2027-09-23", "frenchRev", "Fête de la Fondation de la République");
on("2026-03-30", "frenchRev", "Fête de la Jeunesse");
on("2027-03-31", "frenchRev", "Fête de la Jeunesse");
on("2026-06-08", "frenchRev", "Fête de l'Être suprême");
on("2026-06-28", "frenchRev", "Fête de l'Agriculture");

// 'Pataphysical report.
on("2026-11-01", "pataphysical", "Occultation of Alfred Jarry");
on("2027-11-01", "pataphysical", "Occultation of Alfred Jarry");
on("2026-04-06", "pataphysical", "Invention of 'Pataphysics");
on("2027-04-06", "pataphysical", "Invention of 'Pataphysics");

// Thelemic report.
on("2026-03-20", "thelemic", "Feast for the Equinox of the Gods");
on("2026-04-08", "thelemic", "Feast for the Three Days");
on("2026-08-12", "thelemic", "Feast for the First Night");

console.log(`feasts: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
