[Bản tiếng Việt](assumption.vi.md)

# Assumptions

The challenge leaves several details open. These are the decisions I made, each with the reason. The questions I would ask to confirm them are in [question.md](question.md).

## 1. Input

- The program is a **local web page**. The user opens it in a browser, pastes **one URL** into a single input box and presses *Find tables*. Someone who just wants a chart should not need a terminal; one box and one button is all the input the task needs.
- Only **Wikipedia article URLs** are accepted: `http(s)://<lang>.wikipedia.org/wiki/<Title>` (any language, mobile `.m.` included). The task says "a Wikipedia page"; other sites have no common table markup, so rejecting them early gives a clear error instead of a wrong chart.
- `/w/index.php?title=…` URLs and edit, history and diff pages (`?action=edit`, `?action=history`, `?diff=…`) are rejected as "not an article URL": they show an editor or a list of changes, not the article's tables.
- The page is downloaded by the program's local server, not by the browser, once per *Find tables*, with a 15-second timeout and an identifying `User-Agent` (Wikipedia's policy for automated clients). No retries, no caching. A browser page may not read HTML from another site (wikipedia.org sends no CORS header for article pages), and keeping the download and parsing in Node keeps every rule in one place, covered by the same tests.
- Problems the user can fix (bad URL, page not found, no table) are shown as **one readable line under the input box**; the page stays usable for the next URL.

## 2. Which table

- A "table" means a **data table**, i.e. a `<table class="wikitable">`. Infoboxes, navboxes, notice boxes and layout tables are ignored. That is the class Wikipedia uses for data tables, including the sample in the challenge.
- After *Find tables*, **every data table is listed** in page order, with its **name** and number of rows. The name is the table's caption; without one, the heading of the section it sits in (on the sample page: *Indoor*, *Outdoor*); otherwise "Table N". The page decides nothing on the user's behalf: on the sample page a small "indoor" table comes before the main one, and only the reader knows which one they meant.
- **The user clicks a table name to draw it.** The chart appears below the list, on the same page; clicking another name replaces it. A page with exactly one usable table draws it at once (there is nothing to choose).
- A table without a numeric column is still listed, greyed out, with the reason ("no numeric column"), so the user sees that it was found and why it cannot be drawn.
- Leading rows made only of `<th>` cells are the header. Multi-row headers are joined (`Height` + `m` → `Height m`). Rows with only `<th>` in the body (section rows like "1990s") are skipped. A header cell that spans the whole table is a title bar (`vte List of chemical elements`) and is left out of the column names.
- `rowspan`/`colspan` cells are copied into every slot they cover so values stay in the right column. Tables nested inside a cell are removed.

## 3. Which column is "numeric"

- A cell is numeric when, after removing footnotes (`[1]`) and text in brackets (`(4 ft 9 in)`), it is **one number with an optional short unit or currency**: `1.46 m`, `12,345`, `−3.5`, `45%`, `$1,200`. A unit written in full is read as its short form: `8,849 metres` = `8,849 m` (metres, feet, miles, seconds, kilograms, …). Any other word after the number makes it a name, not a value (`2 Fast 2 Furious`, `432 Park Avenue`).
- Text that only *starts* with a number is not numeric: `20 May 1922`, `1990–1995`, `4 ft 9 in`. Otherwise a Date column would be plotted as day-of-month.
- The value plotted is the first number of the cell, i.e. the **unit written first** (metres in the sample).
- A scale multiplies the number: `$900 million`, `12bn`, `5k`. A single letter is a scale only after a currency (`£5m`); `5 m` stays five metres; `3.5 M` is not read. Dropping the scale would plot values a million times too small.
- **One unit per chart.** Values in another unit than most of the column (`6 ft` among metres, `£` among `$`) are skipped, not converted. If two units are equally common, values with a unit are skipped. A wrong point is worse than a missing one.
- `,` is a thousands separator and `.` the decimal point (English Wikipedia convention). A column that shows the European convention (`3.782.202`) is not read at all.
- A cell marked "not applicable" by Wikipedia (`class="table-na"`, shown as `—N/a`) is empty.
- A column is numeric when **at least 80%** of its non-blank cells are numeric and it has **at least 2** numbers (one point is not a graph). Blank placeholders (`—`, `-`, `n/a`, `?`, empty) are ignored. Real tables contain the odd "unofficial" or annotated value; 100% would reject them.
- A column of **row headers** (`<th scope="row">`) is never offered, even when it holds numbers: it names its row (an artist, or the rank `1` on a list of companies). When it is text, it labels the points instead.
- Once a table is chosen, the page shows **every numeric column as a button** and draws one of them; the user clicks another to redraw. The one drawn first is the first column that does not just number the rows:
  - a **counter**, recognised by its values whatever its header (`Z`, an empty header, `Ranks`): whole numbers that start at 1, never go down and never run ahead of their row (`1, 2, 2, 4` is a rank with a tie);
  - a column headed like an index: `#`, `No.`, `Rank`, `Pos.`, `Year`, `Ref.`.

  These are drawn first only when the table has no other numeric column.
- Rows whose value cannot be read are **skipped**, and the page shows how many.

### What Wikipedia's markup says about a column (checked on 136 wikitables of 15 pages)

Wikipedia writes no attribute that says "this column is a rank" or "this column is a measurement", so the rules above read the values. The markup that does exist was checked one by one:

- **Used**: `<th scope="row">` (700 cells) marks the cell that names a row; `class="table-na"` (117 cells) marks a "not applicable" cell.
- **Not used**, because it would mislead: `data-sort-type="number"` on a header (84 cells) is rare and also marks rank columns (the unnamed rank column of the tallest-buildings list has it), so "sorts as a number" does not mean "worth plotting"; `text-align:right` (about 1,900 cells) is applied unevenly, even within one column; `data-sort-value` (354 cells) is a sort key, not the value (`s-block` sorts as `1001`, a mountain as `Everest, Mount`).
- **Used together with the values**: the row classes `static-row-numbers-norank` (not numbered with the others), `static-row-header`, `sortbottom`, `sorttop` (kept in place when sorting). They mark totals (`World`) but also unranked members (`Taiwan` and 41 other territories on the population page), so alone they would remove real data. See "Total rows" below.
- In a table with `class="static-row-numbers"` the rank numbers are drawn by CSS and are not in the HTML at all, so there is no rank column to avoid.

### Total rows

- A row is a **total**, and is not drawn, when both are true: Wikipedia keeps it outside the table's order (one of the classes above), **and** its value in the drawn column equals the sum of the other rows, within 10 %. "World" is not a country next to India: drawn with them, its 8.2 billion stretched the Y axis to 10B and flattened every country at the bottom. The two signals are needed together. The class alone would also remove Taiwan and 41 other territories (real data). The sum alone could hit a table of two equal rows. Measured on the real pages: World is 1.02× the sum of the other rows (1.04× in "% of world", figures from different dates), Taiwan 0.003×, so the 10 % margin is far from both.
- A total that Wikipedia does not mark is drawn like any other row.

## 4. The graph

- A **line chart** of the values of the chosen numeric column (Y), **in table order** (X): one step per row of the table. A row without a value leaves a gap in the line, so points after it keep their real row. The task asks to plot "the values in the numeric column" and says nothing about the X axis. Table order is the choice that adds nothing to the data: no second column is turned into numbers.
- **The X axis names the rows** instead of numbering them, with the text of their cells shown exactly as written:
  - with the **date** of each row when the table has a date column whose dates never go back in time (a progression, like the sample page: *20 May 1922 … 7 July 2024*). Axis title: "Date";
  - otherwise with the **name** of each row (the row-header column, else the first text column: country, building, athlete). Axis title: "Country";
  - otherwise with the row number. Axis title: "Row".

  "Row 1, 5, 9…" told the reader nothing. A date column is recognised by its years (1000–2099) in at least 80 % of its cells. It must be in date order, so a ranking that merely has a "Year built" column keeps its names. The dates are **never converted to a time**: the spacing stays one step per row, so an unusual or ambiguous date (*03/04/1922*, *c. 1950*) cannot put a point in the wrong place. A real time axis is listed as an open question.
- About ten labels are written under the axis, always the first and the last row; long ones are cut with "…". Every point's tooltip has its row label, its date when it adds something, and the exact value.
- Title = table caption, or the article title if there is no caption. Y axis label = column header.
- The Y axis uses round steps (1, 2, 5 × 10<sup>n</sup>) and does not start at zero, so small changes stay visible. Big numbers are written short without being rounded (*8B*, *1.25M*, *250,000*).
- Only this chart is drawn. Bar, scatter and histogram charts were considered and left out: the task asks for the values of **one** column; a scatter needs two, a histogram draws counts instead of the values.
- **No pie chart, even for a column of percentages.** A pie draws each value as a share of one whole, which is right only when the rows are parts of the same total, do not overlap and add up to 100 %. A "%" sign guarantees none of this:
  - "% of world" on the population page: with the World row (100 %) the column adds up to about 200 %; without it there are 239 slices, unreadable;
  - a rate of each row (unemployment, literacy, batting %, urban population): each % is of a different whole, 195 countries at about 60 % add up to about 11,700 %;
  - growth, inflation, change in %: values can be negative, they are not shares;
  - a top 10 (market share): less than 100 %, the "others" are missing, so every slice is drawn too big;
  - overlapping groups (religions, languages spoken): more than 100 %;
  - a percentage over time (a progression): a series in time, not parts of a whole.

  The task asks to plot "the values in the numeric column". A pie plots their share of the sum instead, a transformation that is only true in the rare table that passes every check above (sum ≈ 100 %, no negative value, no 100 % row, few rows). The line chart shows the values themselves in every case.

## 5. Output

- The image format is **SVG**. It is a standard image format that every browser opens, and it can be written as plain text, so no graphics library is needed (I chose not to use external libraries, although the challenge allows them). PNG would need a rasteriser and a PNG encoder.
- The chart is shown **on the page, under the table list**, and a *Download SVG* button saves it as an image file named after the article and the table (for example `Women's high jump world record progression - Outdoor.svg`). The task's output is an image file; the button gives exactly that, while the user can first check the chart.

## 6. Technology

- TypeScript run directly by **Node.js ≥ 22.18** (built-in type stripping): no `tsc`, no `npm install`, **zero dependencies**. Built-ins used: `fetch`, `node:http`, `node:test`, `node:fs`.
- `npm start` starts a small server and the user opens `http://127.0.0.1:3000` in a browser (another port with `PORT=3001 npm start`). The server only listens on this computer (`127.0.0.1`) and only downloads `*.wikipedia.org` pages. It is a tool for one person on their own machine, not a public web service; a server that fetches any URL it is given could be abused to reach other machines.
- The page itself is **one HTML file with a little plain JavaScript**: no framework, no build step. It asks the server for the list of tables, then for the SVG of the chosen table, and puts the SVG into the page.
- HTML is read with regular expressions instead of a DOM parser. This is acceptable only because Wikipedia serves well-formed, generated HTML; it is not a general HTML parser.
- There is no command-line interface: the browser page is the only way in.
