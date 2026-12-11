/**
 * Minimal HTML table extraction for Wikipedia pages.
 *
 * No external parser is allowed, so this relies on regular expressions. That is
 * safe enough here because Wikipedia serves well-formed, machine-generated HTML
 * (every <tr>, <td>, <th> is closed). It is NOT a general-purpose HTML parser.
 */

export interface Table {
  /** What the page shows the user: the caption, else the section heading, else "Table N". */
  name: string;
  caption: string;
  /** Heading of the article section the table sits in ("Outdoor"), or "". */
  section: string;
  /** One header per column; multi-row headers are joined ("Height m"). */
  headers: string[];
  /** Plain-text cell values, already expanded for rowspan/colspan. */
  rows: string[][];
  /** Columns whose body cells are row headers (<th scope="row">): they name a row, they are not values. */
  rowHeaderColumns: number[];
  /**
   * Indexes in `rows` of the rows that stand outside the table's order (see UNRANKED_ROW):
   * a total such as "World", but also territories listed among countries. See series.ts.
   */
  unrankedRows: number[];
}

interface Cell {
  text: string;
  isHeader: boolean;
  isRowHeader: boolean;
  /** Number of columns the cell spans (colspan). */
  span: number;
}

/**
 * Classes of rows that stand outside the table's order: not numbered with the
 * others (static-row-numbers-norank), kept in place when sorting (static-row-header,
 * sortbottom, sorttop). Totals such as "World" use them, but so do territories.
 */
const UNRANKED_ROW = /\bclass\s*=\s*["'][^"']*\b(?:static-row-numbers-norank|static-row-header|sortbottom|sorttop)\b/i;

/** One <tr> of the grid; `unranked` marks a row Wikipedia does not number with the others. */
type GridRow = Cell[] & { unranked?: boolean };

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  nbsp: ' ', thinsp: ' ', ensp: ' ', emsp: ' ',
  minus: '−', ndash: '–', mdash: '—', frasl: '⁄',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code.startsWith('#')) {
      const isHex = code[1] === 'x' || code[1] === 'X';
      const point = isHex ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

/**
 * Escapes "<" and ">" inside quoted attribute values. Wikipedia puts JSON with
 * HTML in attributes (data-mw='{"html":"<span>January</span>"}'); without this,
 * the regular expressions below would end the tag at that ">" and leak the JSON
 * into the cell text.
 */
export function escapeAttributeValues(html: string): string {
  return html.replace(/<[a-z][^\s>/]*(?:[^>"']|"[^"]*"|'[^']*')*>/gi, (tag) =>
    tag.replace(/"[^"]*"|'[^']*'/g, (value) => value.replace(/</g, '&lt;').replace(/>/g, '&gt;')),
  );
}

/** Visible text of a cell: drops inline CSS, footnote markers and hidden sort keys. */
export function cellText(html: string): string {
  const text = escapeAttributeValues(html)
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<sup\b[^>]*class="[^"]*\breference\b[^"]*"[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<(\w+)\b[^>]*display:\s*none[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/li>\s*(?=<li\b)/gi, ', ') // list items: Wikipedia's CSS shows them comma-separated
    .replace(/<[^>]+>/g, '');
  // Zero-width characters (word joiner, zero-width space, BOM) are invisible: drop them.
  return decodeEntities(text).replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
}

function spanAttr(attrs: string, name: string): number {
  const value = Number(attrs.match(new RegExp(`\\b${name}\\s*=\\s*["']?(\\d+)`, 'i'))?.[1]);
  // Guard against absurd values (e.g. rowspan="9999") blowing up the grid.
  return Number.isInteger(value) && value > 1 ? Math.min(value, 1000) : 1;
}

/** Removes tables nested inside a table so their cells are not mixed into the parent. */
function removeNestedTables(html: string): string {
  const innermost = /<table\b[^>]*>(?:(?!<table\b)[\s\S])*?<\/table\s*>/gi;
  let previous: string;
  do {
    previous = html;
    html = html.replace(innermost, '');
  } while (html !== previous);
  return html;
}

/** Every <table> on the page (any depth), in document order, as [openingTag, innerHtml]. */
function findTables(html: string): Array<[string, string, number]> {
  const found: Array<{ start: number; open: string; inner: string }> = [];
  const stack: Array<{ start: number; open: string }> = [];
  for (const match of html.matchAll(/<table\b[^>]*>|<\/table\s*>/gi)) {
    const index = match.index ?? 0;
    if (match[0][1] !== '/') {
      stack.push({ start: index, open: match[0] });
    } else {
      const opened = stack.pop();
      if (opened) {
        found.push({ ...opened, inner: html.slice(opened.start + opened.open.length, index) });
      }
    }
  }
  return found.sort((a, b) => a.start - b.start).map((t) => [t.open, t.inner, t.start]);
}

/** Builds a rectangular grid, copying rowspan/colspan cells into every slot they cover. */
function buildGrid(tableHtml: string): GridRow[] {
  const grid: GridRow[] = [];
  const carried: Array<{ cell: Cell; rowsLeft: number } | undefined> = [];

  for (const [, rowAttrs, rowHtml] of tableHtml.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr\s*>/gi)) {
    const row: GridRow = [];
    row.unranked = UNRANKED_ROW.test(rowAttrs);
    let col = 0;
    const takeCarried = () => {
      for (let span = carried[col]; span && span.rowsLeft > 0; span = carried[col]) {
        row[col++] = span.cell;
        span.rowsLeft--;
      }
    };

    for (const [, tag, attrs, inner] of rowHtml.matchAll(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)) {
      takeCarried();
      const isHeader = tag.toLowerCase() === 'th';
      const colspan = spanAttr(attrs, 'colspan');
      const cell: Cell = {
        // class="table-na" is Wikipedia's "not applicable" cell ("—N/a"): it holds no value.
        text: /\bclass\s*=\s*["'][^"']*\btable-na\b/i.test(attrs) ? '' : cellText(inner),
        isHeader,
        isRowHeader: isHeader && /\bscope\s*=\s*["']?row\b/i.test(attrs),
        span: colspan,
      };
      const rowspan = spanAttr(attrs, 'rowspan');
      for (let i = colspan; i > 0; i--) {
        row[col] = cell;
        carried[col] = rowspan > 1 ? { cell, rowsLeft: rowspan - 1 } : undefined;
        col++;
      }
    }
    takeCarried();
    if (row.length > 0) grid.push(row);
  }
  return grid;
}

export function parseTable(innerHtml: string): Table {
  const html = removeNestedTables(escapeAttributeValues(innerHtml));
  const caption = cellText(html.match(/<caption\b[^>]*>([\s\S]*?)<\/caption\s*>/i)?.[1] ?? '');
  const grid = buildGrid(html);
  const width = Math.max(0, ...grid.map((row) => row.length));

  // Leading rows made only of <th> are the header; everything with a <td> is data.
  let headerCount = 0;
  while (headerCount < grid.length && grid[headerCount].every((cell) => !cell || cell.isHeader)) {
    headerCount++;
  }

  const headers = Array.from({ length: width }, (_, col) => {
    // A cell spanning several header rows appears more than once: keep it once.
    // A cell spanning the whole width is a title bar ("vte List of …"), not part of a column name.
    const parts = new Set(
      grid.slice(0, headerCount).map((row) => row[col]).filter((cell) => cell && (width === 1 || cell.span < width)),
    );
    const text = [...parts].map((cell) => cell.text).filter(Boolean).join(' ');
    return text || `Column ${col + 1}`;
  });

  const body = grid
    .slice(headerCount)
    .filter((row) => row.some((cell) => cell && !cell.isHeader)); // skip mid-table section headers
  const rows = body.map((row) => Array.from({ length: width }, (_, col) => row[col]?.text ?? ''));
  const unrankedRows = body.flatMap((row, i) => (row.unranked ? [i] : []));
  // A column is a row-header column when most body rows have a <th scope="row"> in it.
  const rowHeaderColumns = headers
    .map((_, col) => col)
    .filter((col) => body.filter((row) => row[col]?.isRowHeader).length * 2 > body.length);

  return { name: caption, caption, section: '', headers, rows, rowHeaderColumns, unrankedRows };
}

/**
 * Article headings with their position. Only headings with an id belong to the
 * article ("<h3 id=\"Outdoor\">", or the older "<span class=\"mw-headline\" id=…>");
 * the skin's own headings such as "Contents" have none.
 */
function findHeadings(html: string): Array<{ index: number; text: string }> {
  const headings: Array<{ index: number; text: string }> = [];
  for (const match of html.matchAll(/<h[2-6]\b([^>]*)>([\s\S]*?)<\/h[2-6]\s*>/gi)) {
    const [, attrs, inner] = match;
    if (!/\bid\s*=/i.test(attrs) && !/\bmw-headline\b/.test(inner)) continue;
    const withoutEditLink = inner.replace(/<span\b[^>]*\bmw-editsection\b[\s\S]*?<\/span>\s*<\/span>|<span\b[^>]*\bmw-editsection\b[^>]*>[\s\S]*?<\/span>/gi, '');
    headings.push({ index: match.index ?? 0, text: cellText(withoutEditLink) });
  }
  return headings;
}

/**
 * Data tables on Wikipedia carry the "wikitable" class; layout tables, infoboxes
 * and navboxes do not, so they are ignored.
 */
export function extractTables(pageHtml: string): Table[] {
  const html = escapeAttributeValues(pageHtml);
  const headings = findHeadings(html);
  return findTables(html)
    .filter(([open]) => /class\s*=\s*["'][^"']*\bwikitable\b/i.test(open))
    .map(([, inner, start]) => ({ ...parseTable(inner), section: headings.findLast((h) => h.index < start)?.text ?? '' }))
    .filter((table) => table.rows.length > 0)
    .map((table, i) => ({ ...table, name: table.caption || table.section || `Table ${i + 1}` }));
}
