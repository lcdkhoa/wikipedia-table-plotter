# Wikipedia Table Plotter

A  **web page that runs on your own computer**. You paste the address (URL) of a Wikipedia
article into one box, the page lists the article's tables, you click the one you want and a
**line chart** of its numbers appears right below. A button saves the chart as an image file (`.svg`).

It is my answer to the Detector Inspector engineering challenge (see [CHALLENGE.md](./CHALLENGE.md)).

Example chart, made from the *Outdoor* table of
[Women's high jump world record progression](https://en.wikipedia.org/wiki/Women%27s_high_jump_world_record_progression):

![Women's high jump chart](output/high-jump.svg)

---

## Contents

1. [Getting started (step by step)](#getting-started-step-by-step)
2. [Using the page](#using-the-page)
3. [Troubleshooting](#troubleshooting)
4. [Running the tests](#running-the-tests)
5. [How it works](#how-it-works)
6. [Assumptions](#assumptions)
7. [Limitations and next steps](#limitations-and-next-steps)
8. [Project structure](#project-structure)

---

## Getting started (step by step)

### Step 1 – Install Node.js (only once)

The program is written in TypeScript and runs on **Node.js version 22.18 or newer**.

- **Windows** – download the "LTS" installer from <https://nodejs.org> and click *Next* until it
  finishes. Or, in PowerShell: `winget install OpenJS.NodeJS.LTS`
- **macOS** – download the installer from <https://nodejs.org>, or run `brew install node`
- **Linux** – follow <https://nodejs.org/en/download>

After installing, **close and reopen your terminal** (so it sees the new program).

### Step 2 – Open a terminal in the project folder

A *terminal* is a window where you type commands.

- **Windows**: open the `bai-lam` folder in File Explorer, click the address bar, type
  `powershell` and press **Enter**.
- **macOS**: open the *Terminal* app, type `cd ` (with a space), drag the `bai-lam` folder into
  the window and press **Enter**.
- **Linux**: right-click inside the `bai-lam` folder and choose *Open in Terminal*.

Check that Node.js is installed and recent enough:

```bash
node --version
```

You should see `v22.18.0` or a higher number (for example `v24.12.0`).
If you see an error or a lower number, go back to Step 1.

### Step 3 – Start the program

```bash
npm start
```

You should see:

```text
Wikipedia table plotter is running.
Open http://127.0.0.1:3000 in your browser. Press Ctrl+C to stop.
```

**Leave this terminal open** while you use the page: closing it (or pressing `Ctrl+C`) stops the program.

### Step 4 – Open the page

Open a web browser (Chrome, Edge, Firefox, Safari) and go to **<http://127.0.0.1:3000>**.

---

## Using the page

1. Paste the address of a Wikipedia article into the box, for example
   `https://en.wikipedia.org/wiki/Women%27s_high_jump_world_record_progression`,
   and press **Find tables** (internet connection required).
2. The page lists **every table of the article**, with its name and number of rows. The name is the
   table's caption or, without one, the heading of the section it is in (on this page:
   *Women's high jump indoor world record progression* and *Outdoor*). A table that has no column of
   numbers is greyed out, with the reason.
3. **Click a table** to draw it. The chart appears below the list. If the article has only one table
   that can be drawn, it is drawn straight away.
4. Above the chart, every numeric column of that table is a button. The page draws a meaningful one
   first (not a rank or a row number); **click another column** to draw it instead.
5. Under the chart, the rows are named by their date (for a progression like this one) or their name
   (for a ranking). Hover over a point to see its row (e.g. the athlete's name), its date and its value.
6. Press **Download SVG** to save the chart as an image file, named after the article and the table
   (e.g. `Women's high jump world record progression - Outdoor.svg`). Any browser opens it.

Try another article, for example
`https://en.wikipedia.org/wiki/List_of_countries_and_dependencies_by_population`.

---

## Troubleshooting

| What you see | What it means / what to do |
| --- | --- |
| `'node' is not recognized...` / `command not found: node` / same for `npm` | Node.js is not installed, or the terminal was opened before installing. Do Step 1 again, then open a **new** terminal. |
| `SyntaxError` / `Unknown file extension ".ts"` / `EBADENGINE` | Your Node.js is older than 22.18. Install the latest LTS version (Step 1). |
| `npm error enoent Could not read package.json` | The terminal is not in the `bai-lam` folder. Do Step 2 again. |
| `Error: port 3000 is already in use` | Another program (or a second copy of this one) uses port 3000. Close it, or use another port: `PORT=3001 npm start` (PowerShell: `$env:PORT=3001; npm start`) and open `http://127.0.0.1:3001`. |
| The browser says the site can't be reached | The program is not running. Start it again (Step 3) and keep the terminal open. |
| On the page: `Could not download ...: fetch failed` | No internet, or a firewall/proxy blocks Wikipedia. (The tests do **not** need internet.) |
| On the page: `Not a Wikipedia URL: "..."` | The address is not a `*.wikipedia.org/wiki/...` page. Copy the URL from the browser's address bar. |
| On the page: `No data table (class "wikitable") found on the page.` | The article has no data table. Try another article. |

---

## Running the tests

Run these from the `bai-lam` folder. **No internet is needed** – the tests use a saved copy of
a Wikipedia page (`test/fixtures/high-jump.html`) instead of downloading it.

```bash
npm test
```

It finishes in about a second. The end of the output should look like:

```text
ℹ tests 132
ℹ suites 25
ℹ pass 132
ℹ fail 0
```

`fail 0` means everything works. If a test fails, it is marked with `✖` and shows the expected
and the actual value.

About the tests:

- They use Node.js' built-in test runner (`node --test`), so nothing has to be installed.
- **TDD – unit tests** (`test/numeric.test.ts`, `test/html.test.ts`, `test/series.test.ts`,
  `test/chart.test.ts`, `test/wikipedia.test.ts`) cover every pure function. They were written
  before the code in small *red → green → refactor* steps; most are tables of inputs and expected
  outputs (footnotes, merged cells, units, section names, rank columns, ...).
- **BDD – acceptance tests** (`test/app.test.ts`) are written as a *Feature* with *Scenarios*
  (*given* a Wikipedia article, *when* I press "Find tables" / click "Outdoor", *then* the tables are
  listed by name / a chart of "Mark" is drawn / a clear error is shown). They start the real server
  on a free local port and talk to it over HTTP, as the page does.
- The saved page `test/fixtures/high-jump.html` is a trimmed copy of the real page that keeps the
  tricky parts: the skin's "Contents" heading, a notice box, section headings, a small table first,
  footnotes, merged cells and a navigation box.

---

## How it works

| File | Job |
| --- | --- |
| `public/index.html`, `app.js`, `style.css` | The page: URL box, list of tables, column buttons, chart, download button. Plain HTML/CSS/JS. |
| `src/main.ts` | `npm start`: runs the server on this computer only (`127.0.0.1`). |
| `src/server.ts` | Serves the page and two endpoints: `GET /api/tables?url=` and `POST /api/chart`. |
| `src/app.ts` | `findTables()` (URL → named tables) and `drawChart()` (one column → SVG). |
| `src/wikipedia.ts` | Checks that the URL is a Wikipedia article and downloads the page. |
| `src/html.ts` | Finds the data tables (`class="wikitable"`), names them, turns them into rows and columns (merged cells, footnotes, row headers, "N/A" cells). |
| `src/numeric.ts` | Reads numbers and units; decides whether a column is numeric or only counts the rows. |
| `src/series.ts` | Describes each table (numeric columns, the one to draw first) and builds the points of a column. |
| `src/chart.ts` | Draws the line chart as an SVG image. |
| `src/errors.ts` | The `UserError` type: expected problems, shown as one line on the page. |

Design decisions:

- **No dependencies, by my own choice** (the challenge allows any framework). Node.js 22.18+ runs
  TypeScript directly and has `fetch`, an HTTP server and a test runner built in, so there is nothing
  to install and nothing that can break during installation.
- **The server downloads, the browser shows.** Wikipedia article pages cannot be read by a page from
  another site (no CORS header), and keeping all the table rules in Node keeps them in one tested place.
  The article is downloaded **once** per "Find tables"; switching tables or columns does not download it again.
- **Local only.** The server only listens on `127.0.0.1` and only downloads `*.wikipedia.org` pages.
- **SVG output.** SVG is plain text, so the chart is drawn without any graphics library, it stays
  sharp at any size, and every browser can open it.
- **A wrong point is worse than a missing one.** A cell is read only when it is clearly one number
  (`17 June 1922` is **not** 17); values in another unit are left out, not mixed in.

More detail: [docs.md](docs.md) (design), [assumption.md](assumption.md) (assumptions),
[question.md](question.md) (questions I would ask before building it for real).

---

## Assumptions

- The input is a **Wikipedia article** URL in any language, desktop or mobile:
  `https://<lang>.wikipedia.org/wiki/<Title>` (e.g. `en`, `vi`, `en.m`), pasted into the page.
- Only tables with the `wikitable` class are data tables; infoboxes, navigation boxes and layout
  tables are ignored. A title bar spanning the whole table is not part of the column names.
- **Which table:** the user chooses from the list. Nothing is guessed.
- **Which column:** every numeric column is offered. The one drawn first is the first that does not
  just number the rows: not a column of row headers (`<th scope="row">`), not a counter
  (`1, 2, 3, ...` whatever its header, e.g. `Z` or an empty header) and not a `#`, `No.`, `Rank`,
  `Year` column.
- A column is numeric if **at least 80 %** of its non-empty cells are numbers. Rows without a number
  are skipped and leave a gap in the line.
- Footnotes (`[1]`), text in brackets such as unit conversions (`(5 ft 9 in)`), thousands
  separators (`12,345`), the Unicode minus sign and trailing markers (`*`, `†`) are removed
  before reading a number. A unit written in full is read as its short form (`8,849 metres` = `8,849 m`).
- **One unit per chart.** A value in another unit than most of the column (`6 ft` among metres,
  `£` among `$`) is skipped, not converted and not mixed in.
- A column written the European way (`3.782.202`, where `562.764` means 562,764) is not read at
  all, because guessing would plot values 1000 times too small. Cells marked "N/A" by Wikipedia are empty.
- The chart is a line of the column's values **in table order**. The X axis names each row by its
  **date** when the table lists its rows in date order (`20 May 1922 … 7 July 2024` on the sample page),
  else by its **name** (country, building, athlete), else by its row number. Dates are shown as written,
  never converted, so one odd date cannot misplace a point. A row without a value leaves a gap in the line.
- A **total row** such as `World` is not drawn: Wikipedia marks it as standing outside the
  table's order **and** its value is the sum of the other rows (±10 %). Territories that are also marked
  (Taiwan…) are not totals, so they are drawn.
- Only a line chart. **No pie chart, even for a `%` column**: a pie is right only when the rows are parts of one
  total adding up to 100 %, and a `%` does not guarantee it (`% of world` adds up to 200 % with the World row,
  rates such as unemployment are each of a different whole, growth rates can be negative). Bar, scatter and
  histogram charts also go beyond "plot the values of a numeric column".

All of them, with the reasons, in [assumption.md](assumption.md).

---

## Limitations and next steps

- Times (`2:03.4`), ranges (`1990–1995`) and fractions are not treated as numbers.
- No unit conversion: values in a second unit are skipped rather than converted.
- The X axis is the table order: dates name the rows but are not placed on a real time scale (ten
  years and one month between two records take the same space). A time scale is a possible next step.
- A total row that Wikipedia does not mark is plotted like the others and can flatten the rest of the line.
---

## Project structure

```text
.
├── bai-lam/              the program (code only)
│   ├── public/           the web page (index.html, app.js, style.css)
│   ├── src/              program code (see "How it works")
│   ├── test/             automated tests
│   │   └── fixtures/     saved Wikipedia page used by the tests (no internet needed)
│   └── package.json      project info and the `start` / `test` commands
├── output/               example charts
├── docs/                 image used by CHALLENGE.md
├── CHALLENGE.md          the challenge
├── README.md             this file
├── docs.md               design notes
├── assumption.md         assumptions
├── question.md           open questions
└── *.vi.md               Vietnamese versions of docs, assumption and question
```
