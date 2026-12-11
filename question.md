[Bản tiếng Việt](question.vi.md)

# Questions I would ask before building it for real

Each question lists what the current solution does until it is answered (details in [assumption.md](assumption.md)).

## Scope & users

1. Who runs it and how: a developer on the command line, a scheduled job, or a web/API endpoint?

   Now: a local web page (one URL box), served by a small server on the user's own computer.

2. Only Wikipedia, or any web page with an HTML table?

   Now: Wikipedia article URLs only.

3. Only English Wikipedia? Other languages write numbers differently (`1,46` in German/French).

   Now: any language is accepted, but numbers are read the English way.

## Choosing the table and column

4. When a page has several tables, which one is wanted: the first, the largest, or should the user always choose? On the sample page the first table in the HTML is the *indoor* table, not the one in the screenshot.

   Now: the user always chooses from the list of tables (drawn at once when only one can be drawn).

5. When a table has several numeric columns, plot the first one, all of them, or let the user choose?

   Now: every numeric column is offered as a button; the first one that does not just number the rows is drawn first.

6. Are year or rank columns "numeric columns" for this purpose?

   Now: only as a last resort.

7. How strict should "numeric" be? Is a column with some missing/annotated values still numeric?

   Now: at least 80% of non-blank cells and at least 2 values.

8. Cells with two units (`1.46 m (4 ft 9 in)`): which unit should be plotted? Should mixed units in one column be converted?

   Now: the first number; values in a second unit are skipped, not converted.

## The graph

9. What should the X axis be: the row order, or another column such as the Date? Should dates be placed on a real time scale (a gap of ten years wider than a gap of one month)?

   Now: row order, each row named by its date (when the dates are in order) or its name; dates are shown as written, never converted.

10. What kind of graph: line, bar, scatter? Should the Y axis start at zero? A ranking (population, revenue) would read better as bars named by country, starting at zero.

    Now: line chart only, Y axis fitted to the data.

11. Should summary rows such as "World" be plotted with the countries?

    Now: no, when Wikipedia marks the row and its value is the sum of the others (±10 %). An unmarked total is still drawn.

12. Are there size, colour or branding requirements for the image?

    Now: a fixed 900 × 540 image, white background, one blue line, Arial; no branding.

## Output & errors

13. Is SVG acceptable, or is a raster format (PNG/JPEG) required? PNG would justify adding a library (or a headless browser), which I chose to avoid: I kept the solution free of external libraries.

    Now: SVG only.

14. Where should the file go, and what if it already exists?

    Now: the chart is shown on the page; *Download SVG* saves it where the browser saves downloads, named after the article and the table.

15. What should happen when nothing can be plotted: a one-line message on the page, or an image saying "no data"?

    Now: a one-line message on the page; a table without a numeric column is listed greyed out, with the reason.

16. Expected volume: one page at a time, or batches of URLs? That decides whether we need retries, rate limiting and caching (Wikipedia limits automated traffic).

    Now: one article per *Find tables*, downloaded once, 15-second timeout; no retries, no rate limiting, no caching.
