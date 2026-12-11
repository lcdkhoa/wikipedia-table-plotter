import { renderLineChart } from "./chart.ts";
import { UserError } from "./errors.ts";
import { extractTables, type Table } from "./html.ts";
import { buildSeries, describeTables, type TableInfo } from "./series.ts";
import { fetchHtml, parseWikipediaUrl, titleFromUrl } from "./wikipedia.ts";

export type Download = (url: URL) => Promise<string>;

export interface PageTables {
  title: string;
  tables: Array<TableInfo & { data: Table }>;
}

export interface Chart {
  svg: string;
  columnName: string;
  plotted: number;
  skipped: number;
  summaryRows: string[];
  fileName: string;
}

/** "Find tables": URL -> HTML -> every data table, named and described. */
export async function findTables(
  input: string,
  download: Download = fetchHtml,
): Promise<PageTables> {
  const url = parseWikipediaUrl(input.trim());
  const tables = extractTables(await download(url));
  if (tables.length === 0) {
    throw new UserError('No data table (class "wikitable") found on the page.');
  }
  const infos = describeTables(tables);
  return {
    title: titleFromUrl(url),
    tables: infos.map((info, i) => ({ ...info, data: tables[i] })),
  };
}

/** Clicking a table or a column: one column of one table -> SVG chart. */
export function drawChart(request: unknown): Chart {
  const { title, table, column } = parseChartRequest(request);
  const series = buildSeries(table, column, title);
  return {
    svg: renderLineChart(series),
    columnName: series.columnName,
    plotted: series.points.length,
    skipped: series.skippedRows,
    summaryRows: series.summaryRows,
    fileName: safeFileName(`${title} - ${table.name}`) + ".svg",
  };
}

/** Characters that Windows, macOS or Linux do not allow in a file name. */
function safeFileName(name: string): string {
  return name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .slice(0, 150)
    .trim();
}

const MAX_ROWS = 20_000;
const MAX_COLUMNS = 500;

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

/**
 * The table comes back from the browser, so it is checked like any outside input:
 * a malformed request gets a short error instead of reaching the chart code.
 */
function parseChartRequest(request: unknown): {
  title: string;
  table: Table;
  column: number;
} {
  const bad = (what: string) =>
    new UserError(`Invalid chart request: ${what}.`);
  if (typeof request !== "object" || request === null)
    throw bad("expected a JSON object");
  const { title, table, column } = request as Record<string, unknown>;
  if (typeof title !== "string") throw bad('"title" must be text');
  if (!Number.isInteger(column)) throw bad('"column" must be a whole number');
  if (typeof table !== "object" || table === null)
    throw bad('"table" is missing');

  const t = table as Record<string, unknown>;
  const {
    name,
    caption,
    section,
    headers,
    rows,
    rowHeaderColumns,
    unrankedRows = [],
  } = t;
  if (
    typeof name !== "string" ||
    typeof caption !== "string" ||
    typeof section !== "string"
  ) {
    throw bad("the table needs a name, a caption and a section");
  }
  if (!isStringArray(headers) || headers.length > MAX_COLUMNS)
    throw bad('"headers" must be a list of text');
  if (
    !Array.isArray(rows) ||
    rows.length > MAX_ROWS ||
    !rows.every((row) => isStringArray(row) && row.length === headers.length)
  ) {
    throw bad("every row must be a list of text, one per column");
  }
  if (
    !Array.isArray(unrankedRows) ||
    !unrankedRows.every((i) => Number.isInteger(i) && i >= 0 && i < rows.length)
  ) {
    throw bad('"unrankedRows" must be a list of row numbers');
  }
  if (
    !Array.isArray(rowHeaderColumns) ||
    !rowHeaderColumns.every((col) => Number.isInteger(col))
  ) {
    throw bad('"rowHeaderColumns" must be a list of column numbers');
  }
  return {
    title,
    table: {
      name,
      caption,
      section,
      headers,
      rows: rows as string[][],
      rowHeaderColumns: rowHeaderColumns as number[],
      unrankedRows: unrankedRows as number[],
    },
    column: column as number,
  };
}
