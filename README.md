# Eleven Days

> *"How to Live Eleven Days in 24 Hours"* — Robert Anton Wilson

An [Obsidian](https://obsidian.md) plugin that shows any date across **eleven calendar systems at once** — the Gregorian calendar plus ten companions, each carrying its own mythology, its own year zero, its own idea of what time is *for*:

👁️ Anno Lucis · 🍎 Discordian · 🌀 'Pataphysical · 🏛️ Poundian · 👑 Thelemic · 🐓 French Revolutionary · 🌙 Islamic · 🐉 Chinese · ☀️ Mayan · 🕎 Hebrew

Drop one code fence into a note and today fans out into eleven todays. Click any card to read that calendar's story. The featured card carries a small **moon phase** glyph — click it to unfold the lunar cycle: tonight's phase and illumination, plus the recent and upcoming new moons, quarters, and full moons with dates — and a **zodiac chip** that opens onto the Sun, Moon, and all eight planets moving through the tropical zodiac, retrogrades and rare events (eclipses, supermoons, meteor showers, a comet almanac) included. The **Year** button (the **+** in the legacy layout) opens the whole year as a grid, for browsing holidays and adding your own annual events. If you keep daily notes, the arrows walk you day to day — even after you've archived old notes into nested folders.

![The dial layout: one ring per calendar, today at twelve o'clock](screenshots/dial.png)

## Layouts

Version 0.3 adds four layouts beside the original. Existing installs keep the original look, now named **Legacy**, until you choose another under **Settings → Appearance → Layout**. The ◔ button on the date card steps through the newer layouts, and a block can pin its own with `layout:`.

| Layout | What it shows |
|---|---|
| **Legacy** | The original card grid, unchanged. |
| **Cards** | The same card grid on your vault theme's own surfaces. |
| **Ledger** | Ten rows on a shared baseline: calendar, day, month and year. |
| **Dial** | One ring per calendar, each cut into that calendar's own months, turned so today stands at twelve o'clock. Past lies to the left, future to the right. |
| **Pie** | Ten wedges around a hub that carries tonight's moon. |

The newer layouts follow your theme, light or dark, and size themselves to the width of the note rather than the window.

### The dial

![Clicking a month on the dial: Shevat, its dates, and how far off it lies](screenshots/dial-detail.png)

- **Rings.** The outer ring belongs to the featured calendar and carries three-letter month labels. Hover a ring to read that calendar in the hub.
- **Click a month** to see its dates, how far away it lies, and every holiday that falls inside it. The detail opens beside the dial, so nothing shifts under the cursor.
- **Dots** mark holidays. Click one for its date and a jump to the year view.
- **Season knobs** on the rim mark where the solar year turns: a small sun at each solstice, a half-lit disc at each equinox. The plugin reads them from the sun's position, so they land on the true dates each year.
- **Today / Next** lists today's holidays and the next few to come.

**Compact** tightens the dial into a short header, about 310 px tall in a 600 px-wide note, with the readout in two columns:

![The compact dial](screenshots/dial-compact.png)

### Pie, ledger, cards

![Pie layout](screenshots/pie.png)

![Ledger layout](screenshots/ledger.png)

![Cards layout](screenshots/cards.png)

### Legacy

![Legacy layout: eleven calendar systems in one block, spectrum-tinted](screenshots/hero.png)

## Why eleven calendars?

The name honors a chapter of Robert Anton Wilson's *Cosmic Trigger*, "How to Live Eleven Days in 24 Hours." Wilson liked to date his writing in half a dozen calendars at once — Gregorian, Discordian, Thelemic, Hebrew, Chinese, and onward — not as a party trick but as an exercise in what he called **model agnosticism**: every calendar is a *map* of time, and no map is the territory. The Gregorian date feels like plain reality until it sits next to ten alternatives, each internally consistent, each once (or still) the "obvious" reckoning for millions of people. Watch the same Tuesday register as a day in Confusion 3192, as ☉ in Cancer in the Aeon of Horus, and as 12 Wind on a 260-day sacred round, and the frame quietly loosens.

Two smaller homages hide in the details. The calendar descriptions keep to **E-Prime** — English without any form of "to be" — a discipline Wilson championed for the same map/territory reasons. And July 23 makes a fine first personal holiday (Maybe Day, as Wilson's readers keep it).

## The eleven systems

| | System | Era | Counts from |
|---|---|---|---|
| 📅 | Gregorian | C.E. | the estimated birth of Jesus Christ; Pope Gregory XIII's 1582 reform |
| 👁️ | Anno Lucis | A.L. | 4000 BCE — the Masonic "Year of Light," the first dawn of civilization |
| 🍎 | Discordian | y.C. | 1184 BCE — the Original Snub, when Eris threw the golden apple |
| 🌀 | 'Pataphysical | E.P. | September 8, 1873 — the birth of Alfred Jarry |
| 🏛️ | Poundian | p.s.U. | October 30, 1921 — Joyce finishes the last words of *Ulysses* |
| 👑 | Thelemic | Anno | 1904 — Crowley receives *The Book of the Law*; years turn at the March equinox |
| 🐓 | French Revolutionary | An | September 22, 1792 — the First Republic; years turn at the Paris autumn equinox |
| 🌙 | Islamic | A.H. | 622 C.E. — the Hejira, Muhammad's emigration from Mecca to Medina |
| 🐉 | Chinese | C.C. | 2698 BCE — the legendary ascension of the Yellow Emperor |
| ☀️ | Mayan | M.C. | 3114 BCE — the creation epoch; Long Count, Tzolk'in, and Haab together |
| 🕎 | Hebrew | A.M. | 3761 BCE — Anno Mundi, reckoned from Biblical genealogies |

## Under the hood

All eleven derive from a single integer day-count hub — the *rata die* / Julian Day Number machinery of Dershowitz & Reingold's *Calendrical Calculations* — with compact Meeus astronomy for the systems that genuinely track the sky:

```mermaid
flowchart TD
    D(["One date in, e.g. 2012-12-21"]) --> HUB["Integer day-count hub<br/>(rata die / Julian Day Number)"]
    HUB --> ARITH["Arithmetic systems<br/>Hebrew · Islamic · Mayan · Discordian<br/>Anno Lucis · 'Pataphysical · Poundian"]
    HUB --> ASTRO["Meeus solar & lunar theory"]
    ASTRO --> T["Thelemic<br/>equinox year + sun-sign months"]
    ASTRO --> F["French Revolutionary<br/>Paris autumn equinox"]
    ASTRO --> C["Chinese<br/>new moons + solar terms"]
    ARITH --> CARDS(["Eleven cards"])
    T --> CARDS
    F --> CARDS
    C --> CARDS

    classDef input fill:#e2e8f0,stroke:#64748b,color:#1e293b
    classDef hub fill:#8b7cf6,stroke:#5b21b6,color:#ffffff
    classDef arith fill:#f5a524,stroke:#b45309,color:#1e1206
    classDef astro fill:#38bdf8,stroke:#0369a1,color:#062033
    classDef output fill:#34d399,stroke:#047857,color:#04120c

    class D input
    class HUB hub
    class ARITH arith
    class ASTRO,T,F,C astro
    class CARDS output
```

No date libraries, no floating-point drift in the day arithmetic, and every calendar degrades independently — if one system ever failed it would show "—" while the other ten carry on.

## The proof

Pretty cards mean nothing if the math lies. A Node regression suite (`npm test`) pins the engine, the sky, and the rare-event calls to independently known anchors, and the whole suite must stay green for any change to land:

```mermaid
flowchart LR
    K1["Mayan GMT anchor<br/>2012-12-21 = 13.0.0.0.0 · 4 Ahau 3 Kankin"] --> S
    K2["Chinese New Year<br/>every year, 1990–2040"] --> S
    K3["Equinoxes vs published UT<br/>within ±30 minutes"] --> S
    K4["Hebrew & Islamic anchors<br/>Dershowitz–Reingold arithmetic"] --> S
    K5["Defensive sweep<br/>43,830 dates × 11 calendars, no holes"] --> S
    K6["Kepler's third law per planet<br/>+ real conjunction/opposition dates"] --> S
    K7["Real eclipse, supermoon & comet dates"] --> S
    E["engine.js + astro.ts + events.ts"] --> S{"npm test<br/>95 assertions"}
    S -->|any failure| X["change rejected"]
    S -->|all green| R["ships"]

    classDef anchor fill:#f5a524,stroke:#b45309,color:#1e1206
    classDef source fill:#8b7cf6,stroke:#5b21b6,color:#ffffff
    classDef gate fill:#e2e8f0,stroke:#64748b,color:#1e293b
    classDef fail fill:#f87171,stroke:#b91c1c,color:#2a0605
    classDef pass fill:#34d399,stroke:#047857,color:#04120c

    class K1,K2,K3,K4,K5,K6,K7 anchor
    class E source
    class S gate
    class X fail
    class R pass
```

## Usage

````markdown
```eleven-days
```
````

That renders today. Options go inside the fence, one per line:

````markdown
```eleven-days
date: 1904-04-08
style: mono
color: #8b7cf6
float: true
nav: false
weekly: false
moon: false
sky: false
weekday: true
emphasis: weekday
featured: thelemic
layout: dial
compact: true
seasons: four
feasts: below
open: year
yearcal: hebrew
```
````

- `date:` — pin the block to a date (`YYYY-MM-DD`). Without it, a daily note shows *its own* day (parsed from the filename); any other note shows today and rolls over at midnight.
- `style:` / `color:` — override the color style for this block (see below).
- `float: true` — stick the calendar to the top of the scroll view.
- `nav: false` / `weekly: false` / `moon: false` / `sky: false` — hide the arrows, the weekly link, the moon phase, or the zodiac chip for this block.
- `weekday: true` / `emphasis: weekday` — lead the title with the weekday instead of the date, and choose which of the two reads largest.
- `featured: thelemic` — pin one system into the featured banner and hide the swap arrows for this block. Any calendar key works: `gregorian`, `illuminati`, `erisian`, `pataphysical`, `poundian`, `thelemic`, `frenchRev`, `islamic`, `chinese`, `mayan`, `hebrew`.
- `layout:` — `legacy`, `cards`, `ledger`, `dial`, or `pie`. Pins this block; its ◔ button then hides.
- `compact: true` — the short-header form of the newer layouts.
- `seasons:` — `four`, `two` (equinoxes only), or `off`, for the knobs on the dial's rim.
- `feasts:` — `below` or `above` places the Today / Next lines; `false` hides them along with the dial's holiday dots.
- `open:` — `year`, `moon`, or `sky` opens that panel when the block first draws. `yearcal:` picks the calendar the year view starts on.

`11days` and `calendar` work as fence aliases, and the command palette offers **Insert calendar block**. Click any small card to read that calendar's story, or use the ▴▾ stepper beside the featured name. The **Year** button (**+** in legacy) opens the year view to add or browse annual holidays.

## The sky

Two glyphs on the featured card open onto the sky. The **moon phase** glyph unfolds tonight's phase and illumination, plus the recent and upcoming new moons, quarters, and full moons with dates:

![Moon phase panel: tonight's phase, illumination, and the surrounding lunar-cycle dates](screenshots/moon-panel.png)

The **zodiac chip** opens the full sky panel: the Sun and Moon's tropical zodiac signs, plus Mercury through Pluto with retrograde marks, plus Black Moon Lilith (⚸, the mean lunar apogee) and the North Node (☊) — a clean 6×2 chart with everything on. A rare-event glyph rides beside the chip on days that earn one — the day's single rarest event, ranked eclipse > planet station > supermoon/micromoon > meteor shower > comet perihelion — with the specifics laid out in the panel's notable-events strip:

![Sky panel on a day with a rare event: total solar eclipse and the Perseids peak, both flagged](screenshots/sky-panel.png)

Planet and node positions come from Meeus lunar theory and JPL's approximate Keplerian elements, accurate to roughly ten arcminutes between 1800 and 2050; outside that range the panel falls back to the Sun and Moon alone. Turn any of it off in settings (or per-block with `moon: false` / `sky: false`); planets and lunar points toggle independently.

## Holidays

The plugin carries two lists, shown together by default:

- **Traditional observances**, new in 0.3: the feasts each calendar's own tradition keeps, each keyed to that calendar's own month and day. About 110 a year across nine calendars.
- **The original list**: the playful one the plugin has always carried, mostly after Robert Anton Wilson.

| Calendar | Traditional observances |
|---|---|
| Gregorian | Solstices and equinoxes, the four cross-quarter days, Easter and the feasts that move with it, Orthodox Pascha, and the fixed feasts from New Year's Day to All Souls'. |
| Hebrew | Rosh Hashanah, Yom Kippur, Sukkot, Hanukkah, Tu BiShvat, Purim, Pesach, Lag BaOmer, Shavuot, Tisha B'Av, and more. |
| Islamic | Islamic New Year, Ashura, Mawlid, Isra and Mi'raj, Ramadan, Laylat al-Qadr, Eid al-Fitr, the Day of Arafah, Eid al-Adha, and more. |
| Chinese | Spring Festival, Lantern Festival, Qingming, Dragon Boat, Qixi, Ghost Festival, Mid-Autumn, Double Ninth, Dongzhi, Laba, New Year's Eve. |
| Mayan | The Haab' New Year and the five nameless days of Wayeb'. |
| French Republican | The national festivals of the Directory, from the Fête de la Fondation de la République to the Fête des Vieillards. |
| 'Pataphysical | The highest-ranked feasts of the Collège's perpetual calendar. |
| Thelemic | The Equinox of the Gods, the Three Days of the Writing of the Book of the Law, the First Night of the Prophet and His Bride, Crowleymas, Crowley's Greater Feast. |
| Illuminati | Maybe Day. |

Three limits worth knowing:

- Islamic dates follow the plugin's arithmetic calendar. A calendar kept by moon sighting can land a day to either side.
- Jewish and Islamic days begin at sunset; the plugin marks the daytime date.
- Observances that move by rules the table cannot state simply (Yom HaShoah, Al-Quds Day) stay out, as does anything the research could not verify. The Discordian list already matched its tradition, and the Poundian calendar awaits a decision on its month names.

Choose the list under **Settings → Holidays → Holiday set**, or switch any calendar's holidays off there.

## Year view

In the newer layouts the **Year** button opens the whole year as a grid, one square per day. A row of tabs redraws the grid in any of the eleven calendars' own months: twelve Gregorian months, five Discordian seasons of 73 days, eighteen Mayan months of 20, thirteen Hebrew months in a leap year.

![Year view on the Discordian calendar: five seasons, its own holidays outlined](screenshots/year-view.png)

- The selected calendar's own holidays wear an outline in its colour; other calendars' holidays show as a muted tint.
- A solid ring marks today; a dashed ring marks the day you picked.
- Click a day to see what lands there, and add or remove your own annual events inline.

### Wheel of the Year (legacy)

In the legacy layout the **+** button opens the original 12×31 Gregorian grid, unchanged:

![Wheel of the Year open on December 25, a crowded day: five systems' feasts, plus a personal event added inline](screenshots/wheel-of-the-year.png)

## Daily-note navigation (optional)

The ‹ › arrows jump between daily notes **by the date in the filename, not a fixed path**:

1. First they look in the same folder as the current note.
2. Then, direction-aware fallback: a note inside your archive checks the archive (including all subfolders) first, then the live daily folder — and vice versa for live notes. Nested archives like `Archive/2026/Summer/` just work.
3. If the note exists nowhere, clicking creates it in the live daily folder.

The live folder and date format auto-detect from the core **Daily Notes** plugin or **Periodic Notes**; every path can be overridden in settings, and the whole navigation layer switches off cleanly if you move through notes some other way.

*Privacy note:* the archive fallback lists vault file **paths** (via `getMarkdownFiles`) to match filenames — it never reads note contents, and nothing leaves your vault (the plugin makes no network requests).

## Color styles

Four ways to tint the cards, set globally in settings or per-block with `style:`:

- **Spectrum** (default) — each system wears its own hue, cascading warm to cool across the grid.
- **Mono** — pick one soft color; the plugin builds a gentle palette around it (a quiet lightness ramp with a whisper of hue drift) so the grid keeps depth without shouting.
- **Warm / cool** — the top row glows warm, the bottom row cool.
- **Weekday** — the whole calendar re-tints each day, cycling seven colors on the classical day-planet correspondences: gold for the Sun's day, silver-blue for the Moon's, scarlet for Mars', yellow for Mercury's, violet for Jupiter's, emerald for Venus', indigo for Saturn's.

![All four color styles on the same date](screenshots/color-styles.png)

## Settings

Every switch takes effect at once, and none of them deletes anything: turning holidays or your own events off only hides them.

### Daily notes

| Setting | What it does |
|---|---|
| Daily-note navigation | Shows or hides the ‹ › arrows that walk between daily notes. |
| Daily-note folder, Date format | Where daily notes live and how their filenames read. Blank auto-detects from Daily Notes or Periodic Notes. |
| Archive root | A folder searched recursively for older daily notes. |
| Weekly-note link, folder, format, archive root | The "Week N" link on the date card and where it points. |

### The sky

| Setting | What it does |
|---|---|
| Moon phase | The moon glyph and its panel (`moon: false` per block). |
| Zodiac chip | The zodiac chip and the sky panel (`sky: false` per block). |
| Planets in the sky panel | Mercury through Pluto, with retrograde marks. |
| Lunar points | Black Moon Lilith and the North Node. |

### The featured card

| Setting | What it does |
|---|---|
| Weekday as the title | Leads with the weekday instead of the date (`weekday:` per block). |
| Title emphasis | Which line reads largest, the date or the weekday (`emphasis:` per block). |
| Featured calendar | Which system leads by default (`featured:` per block). |

### Appearance

| Setting | What it does |
|---|---|
| Layout | Legacy, Cards, Ledger, Dial, or Pie (`layout:` per block). |
| Color style, Mono base color | How the calendars get their colours (see Color styles). |
| Compact | Tighter spacing and a smaller dial for a short header (`compact: true` per block). Newer layouts only. |
| On phones | How the block loads on a phone: compact (the default), header only with a tap to open the calendars, or the same as on the computer. `collapsed: true` folds any single block, on any device. |
| Season knobs on the dial | Four seasons, two halves (equinoxes only), or off (`seasons:` per block). |
| Moon panel background, Sky panel background, Year view background | A colour of your own for each pop-out panel. The arrow puts the theme default back. |

### Holidays

| Setting | What it does |
|---|---|
| Holiday set | Both lists, traditional observances only, or the original list only. |
| Show holidays | The master switch. Off hides every holiday everywhere; your own events stay saved. |
| Holiday strip and dots | The Today / Next lines and the dots on the dial. Off clears them from the face; holidays still appear in the year view (`feasts: false` per block). |
| Holiday strip position | Below the calendars or above them (`feasts: below` / `feasts: above` per block). |
| Your own events | Shows or hides the annual events you added. |
| One switch per calendar | Shows or hides that calendar's built-in holidays. |

### Personal holidays and import

- Add or remove annual events here or in the year view.
- Bulk-import from a JSON file shaped like `{"MM-DD": ["Event", …]}`.
- First-run setup stays re-openable at the bottom of the page.

Holidays live in the plugin's own `data.json`, so they travel with whatever syncs your vault.

## Installing

Until the plugin lands in the community catalog, install with [BRAT](https://github.com/TfTHacker/obsidian42-brat) pointed at this repo, or copy `main.js`, `manifest.json`, and `styles.css` from a release into `.obsidian/plugins/eleven-days/`.

## Developing

```bash
npm install
npm run dev     # esbuild watch mode
npm run build   # typecheck + production bundle
npm test        # engine + sky + rare-event regression suite — keep it green
```

`src/engine.js` holds the calendar math and ports verbatim from its verified original; treat it as read-only unless you extend the test suite first.

## Buy me a coffee (or, uh, a bitcoin?)

No tip jar popup, no subscription, no guilting you into buying me a coffee. My hobby projects cost nothing. They always will. But I do take magic internet money :3

| Coin | Address |
| --- | --- |
| ☕ Bitcoin (BTC) | `bc1qk69hgdnqchv0kjcwv2t9pdlj8ngxllp2pevgxr` |
| 🍵 Ethereum (ETH) | `0x0Bee36423cE9D7c8c8349d56a17a6e90eB691221` |
| 🥤 Solana (SOL) | `esDXQ53bVfKtq6iWknyABBu5KSApCsUGA4nCWNGNUQ8` |

Copy an address from this page only, and compare the first and last characters before sending.

## License

MIT

---

*A footnote for the ones who track these things: this release carries version 0.2.3, cut on July 23. Robert Anton Wilson spent decades logging the 23 enigma — coincidences clustering around that number, a fixation he traced back to a story William S. Burroughs told him — and he read it as one thread in a wider mesh of synchronicity linking events that otherwise share no cause, the pattern* Cosmic Trigger *keeps circling. Consider the version number a small nod into that mesh.*
