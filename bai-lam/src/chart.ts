import { ROW_AXIS_TITLE, type Point, type Series } from "./series.ts";

/**
 * Renders a line chart as an SVG document (an image format any browser opens).
 * SVG is plain text, so it can be produced without any graphics library.
 *
 * X axis: rows in table order (1..n), each tick named by the row's date or name
 * (see Series.xAxis); a row without a value leaves a gap in the line, so every
 * point stays above its own row. Y axis: the numeric values.
 */

const WIDTH = 900;
const HEIGHT = 540;
// The bottom margin holds the slanted X labels and the axis title.
const MARGIN = { top: 60, right: 40, bottom: 110, left: 80 };
/** X labels longer than this are cut with "…"; the full text stays in the point tooltips. */
const MAX_X_LABEL = 16;

const shorten = (text: string) =>
  text.length > MAX_X_LABEL
    ? `${text.slice(0, MAX_X_LABEL - 1).trimEnd()}…`
    : text;
const Y_TICKS = 5;
const MAX_X_TICKS = 10;

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Rounds away floating point noise (0.30000000000000004 -> 0.3). */
const formatNumber = (value: number) => String(Number(value.toPrecision(10)));

const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumSignificantDigits: 10,
});
const grouped = new Intl.NumberFormat("en", { maximumSignificantDigits: 10 });

/**
 * Y axis numbers short enough for the margin: 10000000000 -> "10B", 250000 ->
 * "250,000". Up to 10 significant digits are kept, so a tick is never rounded
 * to a neighbour; the tooltips keep the full value.
 */
export function formatAxisNumber(value: number): string {
  const v = Number(value.toPrecision(10));
  if (Math.abs(v) >= 1_000_000) return compact.format(v);
  return Math.abs(v) >= 10_000 ? grouped.format(v) : String(v);
}

/**
 * Rows named under the X axis: about MAX_X_TICKS of them, evenly spaced, always
 * the first and the last row. A tick closer than half a step to the last one is
 * dropped so the two slanted labels do not overlap.
 */
export function xTickRows(rowCount: number): number[] {
  const step = Math.max(1, Math.ceil(rowCount / MAX_X_TICKS));
  const rows: number[] = [];
  for (let row = 1; row <= rowCount; row += step) rows.push(row);
  if (rows[rows.length - 1] !== rowCount) {
    if (rowCount - rows[rows.length - 1] < step / 2 && rows.length > 1)
      rows.pop();
    rows.push(rowCount);
  }
  return rows;
}

/**
 * Y axis ticks on "round" steps (1, 2 or 5 x 10^n) covering all values,
 * e.g. 1.46..2.09 -> 1.4, 1.5, ..., 2.1. A flat series still gets a visible band.
 */
export function niceTicks(values: number[]): number[] {
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    [min, max] = [min - pad, max + pad];
  }
  const rough = (max - min) / Y_TICKS;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= rough)!;
  const ticks: number[] = [];
  // Integer counter instead of `v += step` so floating point error does not accumulate.
  for (let i = Math.floor(min / step); i * step < max + step; i++)
    ticks.push(i * step);
  return ticks;
}

/** "Nancy Voorhees (USA) · 20 May 1922": the X label is added when it tells something new. */
function tooltipLabel(series: Series, point: Point): string {
  const xLabel = series.xAxis.labels[point.row - 1];
  const addsSomething =
    series.xAxis.title !== ROW_AXIS_TITLE && xLabel && xLabel !== point.label;
  return addsSomething ? `${point.label} · ${xLabel}` : point.label;
}

export function renderLineChart(series: Series): string {
  const { points, rowCount } = series;
  if (points.length === 0) throw new Error("Cannot plot an empty series");

  const plotW = WIDTH - MARGIN.left - MARGIN.right;
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const ticks = niceTicks(points.map((p) => p.value));
  const [yMin, yMax] = [ticks[0], ticks[ticks.length - 1]];

  // A one-row table is drawn in the middle instead of dividing by zero.
  const x = (row: number) =>
    MARGIN.left +
    (rowCount <= 1 ? plotW / 2 : ((row - 1) * plotW) / (rowCount - 1));
  const y = (v: number) =>
    MARGIN.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const bottom = MARGIN.top + plotH;

  const yTicks = ticks
    .map(
      (v) =>
        `<line x1="${MARGIN.left}" x2="${MARGIN.left + plotW}" y1="${y(v)}" y2="${y(v)}" stroke="#e5e5e5"/>` +
        `<text x="${MARGIN.left - 8}" y="${y(v) + 4}" text-anchor="end">${formatAxisNumber(v)}</text>`,
    )
    .join("\n");

  const xTicks = xTickRows(rowCount)
    .map(
      (row) =>
        `<text transform="translate(${x(row)} ${bottom + 16}) rotate(-30)" text-anchor="end">` +
        `${escapeXml(shorten(series.xAxis.labels[row - 1] ?? String(row)))}</text>`,
    )
    .join("\n");

  // One polyline per run of consecutive rows: the line is broken where a row has no value.
  const runs: Point[][] = [];
  for (const [i, p] of points.entries()) {
    if (i > 0 && p.row === points[i - 1].row + 1) runs[runs.length - 1].push(p);
    else runs.push([p]);
  }
  const lines = runs
    .map(
      (run) =>
        `<polyline points="${run.map((p) => `${x(p.row)},${y(p.value)}`).join(" ")}" fill="none" stroke="#1f6feb" stroke-width="2"/>`,
    )
    .join("\n");
  const dots = points
    .map(
      (p) =>
        `<circle cx="${x(p.row)}" cy="${y(p.value)}" r="3.5" fill="#1f6feb">` +
        `<title>${escapeXml(`${tooltipLabel(series, p)}: ${formatNumber(p.value)}`)}</title></circle>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="Arial, sans-serif" font-size="12" fill="#333">
<rect width="100%" height="100%" fill="#fff"/>
<text x="${WIDTH / 2}" y="30" text-anchor="middle" font-size="18" font-weight="bold">${escapeXml(series.title)}</text>
${yTicks}
${xTicks}
<line x1="${MARGIN.left}" x2="${MARGIN.left}" y1="${MARGIN.top}" y2="${bottom}" stroke="#333"/>
<line x1="${MARGIN.left}" x2="${MARGIN.left + plotW}" y1="${bottom}" y2="${bottom}" stroke="#333"/>
<text x="${MARGIN.left + plotW / 2}" y="${HEIGHT - 12}" text-anchor="middle">${escapeXml(series.xAxis.title)}</text>
<text transform="translate(20 ${MARGIN.top + plotH / 2}) rotate(-90)" text-anchor="middle">${escapeXml(series.columnName)}</text>
${lines}
${dots}
</svg>
`;
}
