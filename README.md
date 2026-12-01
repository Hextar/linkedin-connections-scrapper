# LinkedIn connections → CSV / XML

A browser-console script that reads your LinkedIn **Connections** page and exports, for each connection:

| Field | Source on the card |
|---|---|
| **LinkedIn URL** | profile link |
| **Name** | name line |
| **Position** | headline, text before "at" / "presso" / "@" |
| **Company** | headline, text after "at" / "presso" / "@" |
| **Headline** | full headline, unmodified |
| **DoA** (Date of Action) | "Connected on …" / "Collegato il …", converted to `YYYY-MM-DD` |

No install and no extension: everything runs in your own browser tab, and the files are downloaded straight to your computer.

---

## Quick start

1. Open <https://www.linkedin.com/mynetwork/invite-connect/connections/>
2. *(Recommended)* sort by **Recently added**.
3. Open DevTools (**F12**, or **Cmd+Opt+J** on Mac) → **Console**.
   Chrome may ask you to type `allow pasting` first.
4. Paste the whole `linkedin-connections-export.js` script and press **Enter**.

The script scrolls until all connections (or all connections since your threshold date) are loaded, then downloads:

- `linkedin-connections-YYYY-MM-DD.csv`
- `linkedin-connections-YYYY-MM-DD.xml`

Progress is printed in the console (`[LI→XML] 120 connections loaded`, …) and a preview table is shown at the end.

> If Chrome asks whether linkedin.com may **download multiple files**, choose **Allow**, otherwise the second file is blocked.

---

## Keep it as a Chrome Snippet (no copy-paste each time)

1. DevTools → **Sources** → **Snippets** (it may be behind the `»` arrow).
2. **+ New snippet**, name it `linkedin-export`, paste the script, **Ctrl+S** / **Cmd+S**.
3. To run it: on the Connections page, open DevTools, press **Ctrl+P** / **Cmd+P**, type `!linkedin-export`, press **Enter**.

Snippets live in that Chrome profile on that computer only: keep a copy of the `.js` file somewhere safe as a backup.

---

## Configuration

Edit the `CONFIG` block at the top of the script:

| Setting | Default | Meaning |
|---|---|---|
| `since` | `'2026-06-01'` | Export only connections made **on or after** this date (`YYYY-MM-DD`). `''` = everything. |
| `stopAtSince` | `true` | Stop scrolling as soon as a card older than `since` appears. **Only correct when sorted by "Recently added"**; set to `false` for any other sort order. |
| `formats` | `['xml', 'csv']` | Files to download. Use `['csv']` for CSV only. |
| `autoLoadAll` | `true` | Scroll / click "Load more" until the list stops growing. `false` = export only what's already on screen. |
| `minDelayMs` | `1000` | Minimum wait between scroll rounds. |
| `jitterDelayMs` | `500` | Random extra wait (0 – this value) added to each round, so actions don't follow a fixed rhythm. Default wait: 1.0–1.5 s. |
| `maxIdleRounds` | `6` | Stop after this many rounds with no new connections. |
| `maxProfiles` | `Infinity` | Hard cap on the number of connections (e.g. `200`). |

---

## Output

### CSV

UTF-8 (with BOM, so accents display correctly in Excel):

```csv
LinkedIn URL,Name,Position,Company,Headline,DoA,DoA (raw)
https://www.linkedin.com/in/enrico-orr%C3%B9-31775538/,Enrico Orrù,CEO,NV Group Srl e Next Digital Platform Srl,CEO presso NV Group Srl e Next Digital Platform Srl,2026-12-01,"December 1, 2026"
```

### XML

```xml
<?xml version="1.0" encoding="UTF-8"?>
<connections exported="2026-12-01" since="2026-06-01" count="1">
  <connection>
    <linkedinUrl>https://www.linkedin.com/in/enrico-orr%C3%B9-31775538/</linkedinUrl>
    <name>Enrico Orrù</name>
    <position>CEO</position>
    <company>NV Group Srl e Next Digital Platform Srl</company>
    <headline>CEO presso NV Group Srl e Next Digital Platform Srl</headline>
    <doa raw="December 1, 2026">2026-12-01</doa>
  </connection>
</connections>
```

---

## Importing the data

**Google Sheets:** File → Import → Upload → pick the `.csv` → *Replace current sheet*, separator *Detect automatically*, keep *Convert text to numbers, dates, and formulas* ticked. (Sheets cannot import the XML file.)

**Excel:** double-click the `.csv`, or for the XML use Data → Get Data → From File → From XML (Windows) and set the `doa` column type to *Date*.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| A file didn't download | Allow multiple downloads for linkedin.com (icon at the right of the address bar), or type `liDownloadCsv()` / `liDownloadXml()` in the same console to download it again without re-scrolling. |
| "No connection cards found" | Make sure you're on the Connections page. If you are, LinkedIn changed its layout. See *How it works*. |
| "Nothing to export after the date filter" | No connection on the page is dated on/after `since`. |
| Export stops too early | Raise `minDelayMs` (LinkedIn loads slower than the script scrolls), or set `stopAtSince: false` if the list isn't sorted by "Recently added". |
| Position/Company look wrong | The page only shows the headline; the split is a guess. Use the full `Headline` column when it doesn't follow "Role at Company". |
| Some rows have an empty DoA | The date text wasn't recognised; those rows are kept and a warning is printed. |

---

## How it works

LinkedIn's CSS class names are randomised (`ekfayq`, `gbajkh`, …) and change with every release, so the script relies on structure instead. Card structure targeted (LinkedIn 2026 UI):

```
[componentkey^="ConnectionCard_"]
  a[href*="/in/"]                       (photo)
  a[href*="/in/"] > div > p             (name)
                  + div > p > span      (headline)
  p "Connected on December 1, 2026"     (date of action)
```

Dates are recognised in English ("Connected on December 1, 2026") and Italian ("Collegato il 1 dicembre 2026").

If LinkedIn changes the layout, copy the HTML of one connection card (right-click → Inspect → right-click the card's element → Copy → Copy outerHTML) and update `CARD_SEL` / `parseCard()` accordingly.

---

## Notes

- Automated scraping is against LinkedIn's User Agreement. Use the script on your own connections, at a gentle pace (keep the delays).
- LinkedIn also offers an official export with the same data (URL, name, company, position, "Connected On"): **Settings → Data privacy → Get a copy of your data → Connections**.