import { UserError } from './errors.ts';
import type { Table } from './html.ts';
import { isChronological, isCounterColumn, isDateLikeColumn, isIndexLikeHeader, isNumericColumn, readColumn } from './numeric.ts';

export interface Point {
  /** Text describing the row (e.g. the athlete), used as the point tooltip. */
  label: string;
  value: number;
  /** 1-based row of the table the value comes from. */
  row: number;
}

export interface Series {
  title: string;
  columnName: string;
  points: Point[];
  /** Rows of the chosen column that could not be read as a number. */
  skippedRows: number;
  /** Number of rows in the table, so skipped rows keep their place on the X axis. */
  rowCount: number;
  /** Names of the total rows ("World") left out of the chart; see totalRows. */
  summaryRows: string[];
  /** The X axis is the row order; these name each row (its date, else its name, else its number). */
  xAxis: { title: string; labels: string[] };
}

/** Title of the X axis when no column can name the rows. */
export const ROW_AXIS_TITLE = 'Row';

export interface ColumnInfo {
  index: number;
  name: string;
}

/** What the page lists for one table: enough to show it and to offer its columns. */
export interface TableInfo {
  /** 1-based position among the page's data tables. */
  index: number;
  name: string;
  section: string;
  rowCount: number;
  /** Columns that can be plotted; empty when the table has no numeric column. */
  columns: ColumnInfo[];
  /** The column drawn when the user picks the table, or null when there is none. */
  defaultColumn: number | null;
}

const columnValues = (table: Table, col: number) => table.rows.map((row) => row[col]);

/** Numeric columns, except row headers: a <th scope="row"> names its row, it is not a value. */
function plottableColumns(table: Table): number[] {
  return table.headers
    .map((_, col) => col)
    .filter((col) => !table.rowHeaderColumns.includes(col) && isNumericColumn(columnValues(table, col)));
}

/**
 * The column suggested first: the first one that is not a counter (1, 2, 3 ...)
 * and not headed like an index ("#", "Rank", "Year"). Those are suggested only
 * when nothing else is numeric; the user can still pick any listed column.
 */
function suggestColumn(table: Table, columns: number[]): number | null {
  const meaningful = columns.find(
    (col) => !isIndexLikeHeader(table.headers[col]) && !isCounterColumn(columnValues(table, col)),
  );
  return meaningful ?? columns[0] ?? null;
}

export function describeTables(tables: Table[]): TableInfo[] {
  return tables.map((table, i) => {
    const columns = plottableColumns(table);
    return {
      index: i + 1,
      name: table.name,
      section: table.section,
      rowCount: table.rows.length,
      columns: columns.map((col) => ({ index: col, name: table.headers[col] })),
      defaultColumn: suggestColumn(table, columns),
    };
  });
}

/** Text that names each row in the tooltips: the row-header column, else the first text column. */
function labelColumn(table: Table, col: number): number {
  const others = table.headers.map((_, i) => i).filter((i) => i !== col);
  const isText = (i: number) => !isNumericColumn(columnValues(table, i));
  return table.rowHeaderColumns.find((i) => i !== col && isText(i)) ?? others.find(isText) ?? others[0] ?? -1;
}

/**
 * What names each row on the X axis: a date column when the rows are in date order
 * (a progression, like the sample page), else the column that labels the points.
 * The axis stays the row order; only the tick labels change, shown exactly as written.
 */
function xAxis(table: Table, col: number, labelCol: number): Series['xAxis'] {
  const isTimeline = (i: number) => isDateLikeColumn(columnValues(table, i)) && isChronological(columnValues(table, i));
  const dateCol = table.headers.findIndex((_, i) => i !== col && isTimeline(i));
  const isText = labelCol >= 0 && !isNumericColumn(columnValues(table, labelCol));
  const axisCol = dateCol >= 0 ? dateCol : isText ? labelCol : -1;
  return {
    title: axisCol >= 0 ? table.headers[axisCol] : ROW_AXIS_TITLE,
    labels: table.rows.map((row, i) => (axisCol >= 0 && row[axisCol]) || String(i + 1)),
  };
}

/** How far a total may be from the sum of the other rows: their figures often date from different days. */
const TOTAL_TOLERANCE = 0.1;

/**
 * Rows that are the total of the others in this column, such as "World" above the
 * countries. Both signals are needed: Wikipedia does not rank the row, and its value
 * is the sum of the other rows (±10 %). "Not ranked" alone is not enough: territories
 * such as Taiwan are not ranked either, and they are real data.
 */
function totalRows(table: Table, col: number): number[] {
  const values = readColumn(columnValues(table, col));
  const sum = (rows: number[]) => rows.reduce((total, i) => total + (values[i] ?? 0), 0);
  const all = table.rows.map((_, i) => i);
  return table.unrankedRows.filter((i) => {
    const value = values[i];
    const others = sum(all.filter((j) => j !== i && !table.unrankedRows.includes(j)))
      + sum(table.unrankedRows.filter((j) => j !== i));
    return value !== null && value > 0 && Math.abs(value - others) <= TOTAL_TOLERANCE * value;
  });
}

/** The points of one column of one table, as chosen by the user. */
export function buildSeries(fullTable: Table, col: number, pageTitle: string): Series {
  if (!Number.isInteger(col) || col < 0 || col >= fullTable.headers.length) {
    throw new UserError(`Column ${col + 1} does not exist; the table has ${fullTable.headers.length} column(s).`);
  }
  if (!plottableColumns(fullTable).includes(col)) {
    throw new UserError(`Column "${fullTable.headers[col]}" is not numeric.`);
  }

  const labelCol = labelColumn(fullTable, col);
  // A total ("World") would squash every other point at the bottom: it is left out and named.
  const totals = totalRows(fullTable, col);
  const table = { ...fullTable, rows: fullTable.rows.filter((_, i) => !totals.includes(i)), unrankedRows: [] };
  const values = readColumn(columnValues(table, col));
  const points: Point[] = [];
  for (const [i, row] of table.rows.entries()) {
    const value = values[i];
    if (value !== null) {
      points.push({ label: labelCol >= 0 && row[labelCol] ? row[labelCol] : `Row ${i + 1}`, value, row: i + 1 });
    }
  }
  return {
    title: table.caption || pageTitle,
    columnName: table.headers[col],
    points,
    skippedRows: table.rows.length - points.length,
    rowCount: table.rows.length,
    xAxis: xAxis(table, col, labelCol),
    summaryRows: totals.map((i) => (labelCol >= 0 && fullTable.rows[i][labelCol]) || `Row ${i + 1}`),
  };
}
