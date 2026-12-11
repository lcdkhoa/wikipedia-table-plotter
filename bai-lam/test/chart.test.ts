import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeXml, formatAxisNumber, niceTicks, renderLineChart, xTickRows } from '../src/chart.ts';
import type { Series } from '../src/series.ts';

const series = (values: number[], title = 'Title'): Series => ({
  title,
  columnName: 'Mark',
  points: values.map((value, i) => ({ label: `Row ${i + 1}`, value, row: i + 1 })),
  skippedRows: 0,
  rowCount: values.length,
  xAxis: { title: 'Row', labels: values.map((_, i) => String(i + 1)) },
});

const polylinePoints = (svg: string) =>
  svg.match(/<polyline points="([^"]*)"/)![1].split(' ').map((pair) => pair.split(',').map(Number));

describe('xTickRows', () => {
  it('names every row of a short table', () => {
    assert.deepEqual(xTickRows(4), [1, 2, 3, 4]);
  });

  it('keeps the first and the last row, dropping a tick too close to the last one', () => {
    // 57 rows, a tick every 6 rows: 55 would overlap 57, so it is left out.
    assert.deepEqual(xTickRows(57), [1, 7, 13, 19, 25, 31, 37, 43, 49, 57]);
    assert.deepEqual(xTickRows(41), [1, 6, 11, 16, 21, 26, 31, 36, 41]);
  });
});

describe('formatAxisNumber', () => {
  it('writes big numbers short without losing digits, small ones as they are', () => {
    assert.equal(formatAxisNumber(10_000_000_000), '10B');
    assert.equal(formatAxisNumber(1_250_000), '1.25M');
    assert.equal(formatAxisNumber(250_000), '250,000');
    assert.equal(formatAxisNumber(-2_000_000), '-2M');
    assert.equal(formatAxisNumber(1.46), '1.46');
    assert.equal(formatAxisNumber(0.1 + 0.2), '0.3');
  });
});

describe('renderLineChart', () => {
  it('produces an SVG document with one point per value', () => {
    const svg = renderLineChart(series([1.46, 1.5, 2.09]));
    assert.match(svg, /^<\?xml[\s\S]*<svg[\s\S]*<\/svg>\s*$/);
    assert.equal(polylinePoints(svg).length, 3);
    assert.equal(svg.match(/<circle/g)!.length, 3);
  });

  it('draws higher values higher on the image (smaller y)', () => {
    const [[, yLow], [, yHigh]] = polylinePoints(renderLineChart(series([1, 2])));
    assert.ok(yHigh < yLow);
  });

  it('shows the column name, the title and per-point tooltips', () => {
    const svg = renderLineChart(series([1, 2]));
    assert.match(svg, />Mark</);
    assert.match(svg, />Title</);
    assert.match(svg, /<title>Row 2: 2<\/title>/);
  });

  it('keeps the exact value in the tooltip when the axis shows it short', () => {
    const svg = renderLineChart(series([8_232_000_000, 1_429_404_000]));
    assert.match(svg, />8B</);
    assert.match(svg, /<title>Row 1: 8232000000<\/title>/);
  });

  it('escapes text so titles like "R&D <2020>" cannot break the XML', () => {
    assert.match(renderLineChart(series([1, 2], 'R&D <2020>')), /R&amp;D &lt;2020&gt;/);
  });

  it('handles a single value and a flat series without NaN coordinates', () => {
    assert.doesNotMatch(renderLineChart(series([5])), /NaN|Infinity/);
    assert.doesNotMatch(renderLineChart(series([0, 0, 0])), /NaN|Infinity/);
  });

  it('places each point at its table row and breaks the line where a row was skipped', () => {
    // Rows 1, 2 and 4 of 4: row 3 had no number.
    const gap: Series = {
      title: 'T', columnName: 'Mark', skippedRows: 1, rowCount: 4, xAxis: { title: 'Row', labels: ['1', '2', '3', '4'] },
      points: [{ label: 'a', value: 1, row: 1 }, { label: 'b', value: 2, row: 2 }, { label: 'd', value: 4, row: 4 }],
    };
    const svg = renderLineChart(gap);
    const lines = [...svg.matchAll(/<polyline points="([^"]*)"/g)].map((m) => m[1].split(' ').length);
    assert.deepEqual(lines, [2, 1]);
    const xs = [...svg.matchAll(/<circle cx="([^"]*)"/g)].map((m) => Number(m[1]));
    // Equal steps per row: the gap between row 2 and row 4 is twice the step between rows 1 and 2.
    assert.ok(Math.abs((xs[2] - xs[1]) - 2 * (xs[1] - xs[0])) < 1e-6);
    assert.match(svg, />4<\/text>/); // the last tick names the real last row
  });

  it('writes the X axis labels and title given by the series, shortening long labels', () => {
    const svg = renderLineChart({
      ...series([1, 2]),
      xAxis: { title: 'Date', labels: ['20 May 1922', 'A label far too long to fit under the axis'] },
    });
    assert.match(svg, />Date</);
    assert.match(svg, />20 May 1922</);
    assert.match(svg, />A label far too…</);
    assert.doesNotMatch(svg, />Row</);
  });

  it('adds the X label of a point to its tooltip when it says something new', () => {
    const svg = renderLineChart({ ...series([1.46]), xAxis: { title: 'Date', labels: ['20 May 1922'] } });
    assert.match(svg, /<title>Row 1 · 20 May 1922: 1.46<\/title>/);
  });

  it('refuses an empty series', () => {
    assert.throws(() => renderLineChart(series([])));
  });
});

describe('niceTicks', () => {
  it('uses round steps that cover every value', () => {
    assert.deepEqual(niceTicks([1.46, 2.09]).map((v) => Number(v.toFixed(2))), [1.4, 1.6, 1.8, 2, 2.2]);
    assert.deepEqual(niceTicks([0, 1000]), [0, 200, 400, 600, 800, 1000]);
  });

  it('works for negative and flat series', () => {
    assert.deepEqual(niceTicks([-30, 10]), [-30, -20, -10, 0, 10]);
    assert.ok(niceTicks([5, 5]).length >= 2);
  });
});

describe('escapeXml', () => {
  it('escapes the five XML special characters', () => {
    assert.equal(escapeXml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;');
  });
});
