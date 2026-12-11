/**
 * Acceptance tests (BDD style): the web page's server, end to end, over real
 * HTTP on a free local port. Only the download from Wikipedia is replaced by a
 * saved copy of the page, so the tests need no internet.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createServer } from '../src/server.ts';

const ARTICLE = 'https://en.wikipedia.org/wiki/Women%27s_high_jump_world_record_progression';
const fixture = await readFile(new URL('./fixtures/high-jump.html', import.meta.url), 'utf8');

let pageHtml = fixture;
let downloads = 0;
const server = createServer({ download: async () => ((downloads++), pageHtml) });
let base = '';

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

const findTables = (url: string) => fetch(`${base}/api/tables?url=${encodeURIComponent(url)}`);
const drawChart = (body: unknown) =>
  fetch(`${base}/api/chart`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

describe('Feature: draw a chart of a Wikipedia table on a web page', () => {
  describe('Scenario: the user opens the page', () => {
    it('Given the server is running, When I open it, Then I see one box for the URL and a button', async () => {
      const response = await fetch(`${base}/`);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.match(html, /<input[^>]*type="url"/);
      assert.match(html, /<button[^>]*type="submit"[^>]*>Find tables</);
    });
  });

  describe('Scenario: the article has several tables', () => {
    it('Given the article URL, When I press "Find tables", Then every table is listed by name', async () => {
      pageHtml = fixture;
      const response = await findTables(ARTICLE);
      assert.equal(response.status, 200);
      const page = await response.json();
      assert.equal(page.title, "Women's high jump world record progression");
      assert.deepEqual(page.tables.map((t: { name: string }) => t.name),
        ["Women's high jump indoor world record progression", 'Outdoor']);
      assert.deepEqual(page.tables.map((t: { rowCount: number }) => t.rowCount), [2, 4]);
      assert.deepEqual(page.tables[1].columns, [{ index: 0, name: 'Mark' }]);
    });

    it('When I click "Outdoor", Then its "Mark" column is drawn as an SVG I can download', async () => {
      const page = await (await findTables(ARTICLE)).json();
      const outdoor = page.tables[1];
      const response = await drawChart({ title: page.title, table: outdoor.data, column: outdoor.defaultColumn });
      assert.equal(response.status, 200);
      const chart = await response.json();
      assert.equal(chart.columnName, 'Mark');
      assert.equal(chart.plotted, 4);
      assert.equal(chart.skipped, 0);
      assert.equal(chart.fileName, "Women's high jump world record progression - Outdoor.svg");
      assert.match(chart.svg, /^<\?xml[\s\S]*<svg[\s\S]*<polyline/);
      assert.equal(chart.svg.match(/<circle/g).length, 4);
      // The rows are named by their dates under the X axis.
      assert.match(chart.svg, />Date</);
      assert.match(chart.svg, />20 May 1922</);
    });

    it('Then the page was downloaded only once, when I pressed "Find tables"', async () => {
      downloads = 0;
      const page = await (await findTables(ARTICLE)).json();
      await drawChart({ title: page.title, table: page.tables[0].data, column: 0 });
      assert.equal(downloads, 1);
    });
  });

  describe('Scenario: the input cannot be used', () => {
    it('Given a URL that is not a Wikipedia article, Then I get a one-line error and nothing is downloaded', async () => {
      downloads = 0;
      const response = await findTables('https://example.com/x');
      assert.equal(response.status, 400);
      assert.match((await response.json()).error, /Not a Wikipedia URL/);
      assert.equal(downloads, 0);
    });

    it('Given a page without data tables, Then I am told that no data table was found', async () => {
      pageHtml = '<html><body><p>Just text</p></body></html>';
      const response = await findTables(ARTICLE);
      assert.equal(response.status, 400);
      assert.match((await response.json()).error, /No data table/);
      pageHtml = fixture;
    });

    it('Given a column that is not numeric, Then the chart is refused with a reason', async () => {
      const page = await (await findTables(ARTICLE)).json();
      const response = await drawChart({ title: page.title, table: page.tables[1].data, column: 1 });
      assert.equal(response.status, 400);
      assert.match((await response.json()).error, /not numeric/);
    });

    it('Given a table with a "World" total row, Then the total is not drawn and the page is told why', async () => {
      pageHtml = `<h2 id="Sovereign">Countries</h2><table class="wikitable"><tr><th>Location</th><th>Population</th></tr>
        <tr class="static-row-numbers-norank"><td>World</td><td>2,860,000,000</td></tr>
        <tr><td>India</td><td>1,429,404,000</td></tr><tr><td>China</td><td>1,404,890,000</td></tr>
        <tr class="static-row-numbers-norank"><td>Taiwan</td><td>23,204,000</td></tr></table>`;
      const page = await (await findTables(ARTICLE)).json();
      pageHtml = fixture;
      const chart = await (await drawChart({ title: page.title, table: page.tables[0].data, column: 1 })).json();
      assert.equal(chart.plotted, 3); // India, China and Taiwan
      assert.deepEqual(chart.summaryRows, ['World']);
      assert.doesNotMatch(chart.svg, /2860000000/);
    });

    it('Given a malformed chart request, Then it is refused instead of crashing', async () => {
      const response = await drawChart({ table: { rows: 'x' }, column: 'a' });
      assert.equal(response.status, 400);
    });
  });
});
