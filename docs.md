[Bản tiếng Việt](docs.vi.md)

# Wikipedia table plotter – how it works

A small **web page that runs on your own computer**: paste the address of a Wikipedia article, the page lists the article's tables, you click one and a line chart of a numeric column appears below, as an **SVG image** you can download. Written in TypeScript with **no dependencies**. See also [assumptions](assumption.md) and [open questions](question.md).

## 1. How to run

### Requirements

**Node.js 22.18 or newer** (download from [nodejs.org](https://nodejs.org); check with `node --version`). Node runs the `.ts` files directly, so there is nothing to install or build: no `npm install`, no compile step.

### Start the page

```bash
cd bai-lam
npm start
# -> Open http://127.0.0.1:3000 in your browser. Press Ctrl+C to stop.
```

Open `http://127.0.0.1:3000`, paste an article address and press *Find tables*. Click a table name to draw it, click a column button to draw another column, and press *Download SVG* to save the image. If port 3000 is taken: `PORT=3001 npm start` (PowerShell: `$env:PORT=3001; npm start`).

### Run the tests

```bash
cd bai-lam
npm test        # runs test/**/*.test.ts with Node's built-in test runner (no network needed)
```

## 2. Flow

```text
Browser (public/index.html + app.js)            Server (src/, Node)
────────────────────────────────────            ───────────────────
[ URL ] [Find tables] ── GET /api/tables?url= ─► server.ts ─► app.ts findTables()
                                                   ├─ wikipedia.ts  parseWikipediaUrl()  reject before any download
                                                   ├─ wikipedia.ts  fetchHtml()          the only download
                                                   ├─ html.ts       extractTables()      HTML -> Table[] (named)
                                                   └─ series.ts     describeTables()     numeric columns, suggestion
list of tables  ◄──────── JSON {title, tables[] with their data} ──┘

click a table / a column ── POST /api/chart {title, table, column} ─► app.ts drawChart()
                                                   ├─ check the request (it comes from the browser)
                                                   ├─ series.ts     buildSeries()        points, skipped rows
                                                   │    └─ numeric.ts  readColumn() / isCounterColumn()
                                                   └─ chart.ts      renderLineChart()    SVG text
chart under the list, Download SVG ◄──── JSON {svg, columnName, plotted, skipped, fileName}
```

The table data travels with the list, so drawing another table or column never downloads the article again. Everything between the download and the SVG is a pure function. The download function can be injected, so the whole server is tested over real HTTP without the network.

## 3. Modules and functions

| File | Function | What it does |
| --- | --- | --- |
| `public/index.html`, `style.css` | (page) | One labelled URL box and a *Find tables* button; a list of tables; column buttons; the chart and *Download SVG*. Errors are announced with `role="alert"`, progress with `role="status"`. |
| `public/app.js` | (page script) | Calls the two endpoints, builds the list and the buttons with `textContent` (Wikipedia text is never inserted as HTML), parses the SVG with `DOMParser`, saves it with a `Blob` download. |
| `src/server.ts` | `createServer(options)` | `node:http` server: the three page files, `GET /api/tables`, `POST /api/chart`. |
| `src/server.ts` | error handling | `UserError` → 400 with a one-line message for the page; anything else → 500, the stack trace goes to the terminal only. |
| `src/main.ts` | (entry point) | `npm start`: listens on `127.0.0.1` only (port 3000 or `PORT`); explains a port already in use. |
| `src/app.ts` | `findTables(url, download)` | URL → download → every data table with its name, size, numeric columns and suggested column. |
| `src/app.ts` | `drawChart(request)` | Checks the request coming from the browser, builds the series, renders the SVG, proposes a safe file name. |
| `src/wikipedia.ts` | `parseWikipediaUrl(input)` | Accepts `http(s)://*.wikipedia.org/wiki/<Title>` only. Rejects look-alikes such as `wikipedia.org.evil.com` and edit, history or diff pages (`?action=edit`, `?diff=`). |
| `src/wikipedia.ts` | `titleFromUrl(url)` | Decoded article title, used as chart title when the table has no caption. |
| `src/wikipedia.ts` | `fetchHtml(url)` | Built-in `fetch` with 15 s timeout and User-Agent; turns network and HTTP errors into readable `UserError`s. |
| `src/html.ts` | `extractTables(html)` | Finds every `<table>` with class `wikitable`, names it (caption, else the heading of its section, else "Table N") and drops empty ones. |
| `src/html.ts` | `parseTable(innerHtml)` | Removes nested tables, builds the grid (rowspan/colspan), splits header rows from data rows, joins multi-row headers without the full-width title bar, finds the `<th scope="row">` columns, reads `table-na` cells as empty. |
| `src/html.ts` | `escapeAttributeValues(html)` | Escapes `<`/`>` inside attribute values (Wikipedia's `data-mw` JSON) so they cannot end a tag early. |
| `src/html.ts` | `cellText(html)`, `decodeEntities(text)` | Visible text of a cell: removes `<style>`, footnotes, hidden sort keys, tags and invisible characters; decodes entities. |
| `src/numeric.ts` | `parseCell(text)`, `parseNumber(text)` | The number and unit of a cell or `null`: "1.46 m (4 ft 9 in)[1]" → 1.46 m, "$900 million" → 9×10⁸, "8,849 metres" → 8849 m, "20 May 1922" → null. |
| `src/numeric.ts` | `readColumn(values)` | Values of a column in one unit; other units and European-style columns give `null`. |
| `src/numeric.ts` | `isNumericColumn(values)` | ≥ 80% of non-blank cells numeric and ≥ 2 numbers. |
| `src/numeric.ts` | `isCounterColumn(values)` | 1, 2, 3 … (ties allowed): a column that only counts the rows. |
| `src/numeric.ts` | `isIndexLikeHeader(header)` | Recognises `#`, `Rank`, `Year`… headers. |
| `src/numeric.ts` | `isDateLikeColumn(values)`, `isChronological(values)` | A column of dates or years, and whether its years never go back (the rows are in date order). |
| `src/series.ts` | `describeTables(tables)` | For each table: numeric columns (row headers excluded) and the column drawn first (not a counter, not an index). |
| `src/series.ts` | `buildSeries(table, column, pageTitle)` | Points of the chosen column with their table row and a label (row header, else first text column), without the total rows (marked by Wikipedia and equal to the sum of the others); the X axis labels of every row (date column in date order, else the label column, else the row number); counts skipped rows; refuses a column that cannot be drawn. |
| `src/chart.ts` | `renderLineChart(series)` | Writes the SVG: title, gridlines, axes with the X labels of the series (slanted), one polyline per run of rows (a gap where a row has no value), one dot per value with a tooltip. |
| `src/chart.ts` | `xTickRows(rowCount)` | About ten rows to name under the X axis, always the first and the last, without two labels on top of each other. |
| `src/chart.ts` | `formatAxisNumber(value)` | Short Y labels that keep every digit: 8B, 1.25M, 250,000. |
| `src/chart.ts` | `niceTicks(values)` | Round Y axis steps (1, 2, 5 × 10<sup>n</sup>); handles flat and negative series. |
| `src/chart.ts` | `escapeXml(text)` | Escapes titles/labels so text like `R&D <2020>` cannot break the SVG. |
| `src/errors.ts` | `UserError` | Marks expected input errors vs. bugs. |

## 4. Edge cases handled

| Case | Behaviour | Test |
| --- | --- | --- |
| Invalid URL, non-http, non-Wikipedia, look-alike domain, non-article path | One-line error under the box, before any download | `wikipedia.test.ts`, `app.test.ts` |
| Network failure, timeout, HTTP 404/500 | Readable error | (manual) |
| Page without data tables / only notice boxes and navboxes | "No data table found" | `html.test.ts`, `app.test.ts` |
| Several tables, small one first (the sample page) | All listed by name; the user chooses | `html.test.ts`, `app.test.ts` |
| Table without caption; the skin's "Contents" heading; old-style headings with "[edit]" | Named by its section heading, else "Table N" | `html.test.ts` |
| Table without a numeric column | Listed but disabled, with the reason | `series.test.ts` |
| rowspan / colspan, multi-row headers, title bar spanning the table, section rows, short rows, nested tables | Columns stay aligned and correctly named | `html.test.ts` |
| Footnotes, inline CSS, hidden sort keys, HTML entities, invisible characters, attributes containing ">" | Cleaned before parsing | `html.test.ts` |
| Units (also written in full), thousands separators, %, currency, dual units "1.46 m (4 ft 9 in)" | First number used | `numeric.test.ts` |
| Scales "$900 million", "12bn", "£5m"; ambiguous "3.5 M" | Multiplied / not read | `numeric.test.ts` |
| A column mixing units, European numbers "3.782.202" | Odd unit skipped / column not read | `numeric.test.ts`, `series.test.ts` |
| Dates, ranges, imperial "4 ft 9 in", names such as "2 Fast 2 Furious" | Not numeric | `numeric.test.ts` |
| Blank / "—" / "n/a" / `table-na` cells, a few annotated values | Ignored / row skipped | `numeric.test.ts`, `series.test.ts` |
| Row-header column, counter column (Z, unnamed rank), Rank / Year column | Never offered / not drawn first | `series.test.ts` |
| A date column in date order / a ranking with a "Year" column / no text column | X labels are the dates / the names / the row numbers | `series.test.ts`, `numeric.test.ts` |
| Long labels, many rows, very big values, a list inside a cell ("Mount Everest, Sagarmatha") | Cut with "…" / about ten labels / 8B / comma-separated | `chart.test.ts`, `html.test.ts` |
| A total row ("World") marked by Wikipedia and equal to the sum of the others / a marked territory ("Taiwan") | Not drawn / drawn | `html.test.ts`, `series.test.ts`, `app.test.ts` |
| Skipped rows | Gap in the line; later points keep their row number | `series.test.ts`, `chart.test.ts` |
| One value, all values equal, negative values | No NaN; visible band | `chart.test.ts` |
| Special characters in titles | Escaped | `chart.test.ts` |
| Malformed or non-numeric chart request | Refused with a reason | `app.test.ts` |
| Port already in use | Explained, with how to pick another port | (manual) |

## 5. Testing approach (TDD / BDD)

- **Unit tests** for every pure function, mostly table-driven (lists of inputs and expected outputs), written before the code in small red → green → refactor steps. Every rule added for the web page (section names, row headers, `table-na`, units in full, counters, title bars, invisible characters) was first a failing test.
- **Acceptance tests** in `test/app.test.ts` are written as a feature with scenarios (*Given / When / Then*) and drive the real server over HTTP on a free local port: open the page, find the tables of `test/fixtures/high-jump.html` (a trimmed copy of the real page: "Contents" heading, notice box, section headings, small captioned table first, footnotes, inline `<style>`, rowspan, navbox), draw "Outdoor", check that the article was downloaded once, and check the error cases.
- Tests never use the network: the download function is injected. The real pages were checked by hand through the two endpoints (sample page: *Outdoor* → 57 values of "Mark"; companies, chemical elements, tallest buildings, mountains and GDP lists draw a meaningful column first).

## 6. Design choices and limits

- **No dependencies**, my own choice (the challenge allows any framework): I kept the program to what Node.js ships with: built-in `fetch`, `node:http`, `node:test`; TypeScript run by Node's type stripping (so only "erasable" TS syntax is used: no `enum`, imports end in `.ts`). The page is plain HTML, CSS and JavaScript: no framework, no build.
- **The server downloads, the browser shows.** Wikipedia article pages send no CORS header, so the browser could not read them itself; and all the parsing rules stay in one tested place.
- **Local only.** The server listens on `127.0.0.1` and only fetches `*.wikipedia.org`, so it cannot be used from other machines or to reach other sites.
- **Regex-based HTML reading** is the main trade-off. It works because Wikipedia's HTML is generated and well-formed. With libraries I would use a DOM parser (e.g. `cheerio`/`linkedom`) or the Wikipedia REST API, and a chart library for PNG output.
- **SVG output** instead of PNG: a real image format that needs no rasteriser.
- Not handled: tables built with `<div>`s or images, numbers written the European way (`1,46`) are refused rather than read, units are not converted (values in a second unit are skipped), JavaScript-rendered content, times such as `2:01:39`.

## 7. Project layout

```text
.
├─ bai-lam/                 the program (code only)
│  ├─ package.json          scripts: start, test (no dependencies)
│  ├─ public/               the page: index.html, app.js, style.css
│  ├─ src/
│  │  ├─ main.ts            npm start: runs the server on 127.0.0.1
│  │  ├─ server.ts          HTTP routes, errors
│  │  ├─ app.ts             findTables() and drawChart()
│  │  ├─ wikipedia.ts       URL validation + download
│  │  ├─ html.ts            table extraction and naming
│  │  ├─ numeric.ts         numbers, units, numeric / counter columns
│  │  ├─ series.ts          table description + points of a column
│  │  ├─ chart.ts           SVG line chart
│  │  └─ errors.ts          UserError
│  └─ test/                 *.test.ts + fixtures/high-jump.html
├─ output/                  sample charts
├─ README.md  CHALLENGE.md
└─ docs.md  assumption.md  question.md  (+ *.vi.md)
```
