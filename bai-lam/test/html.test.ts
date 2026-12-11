import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { cellText, decodeEntities, extractTables } from '../src/html.ts';

const fixture = readFileSync(new URL('./fixtures/high-jump.html', import.meta.url), 'utf8');

describe('decodeEntities', () => {
  it('decodes named, decimal and hex entities', () => {
    assert.equal(decodeEntities('a&nbsp;&amp;&#8260;&#x2212;b'), 'a &⁄−b');
  });

  it('leaves unknown or invalid entities untouched', () => {
    assert.equal(decodeEntities('&bogus; &#99999999;'), '&bogus; &#99999999;');
  });
});

describe('cellText', () => {
  it('drops footnote markers, inline styles and hidden sort keys', () => {
    const html = '<span style="display:none">000123</span>1.46 m<style>.x{}</style>'
      + '<sup class="mw-ref reference"><a>[1]</a></sup>';
    assert.equal(cellText(html), '1.46 m');
  });

  it('is not fooled by ">" or tags inside attribute values (Wikipedia data-mw JSON)', () => {
    const html = `<span data-mw='{"html":"<b>x</b>","a":">"}'>China</span>`;
    assert.equal(cellText(html), 'China');
  });

  it('removes invisible characters such as the word joiner', () => {
    assert.equal(cellText('Density (\u2060g/cm3\u2060)\u200b'), 'Density (g/cm3)');
  });

  it('separates list items with a comma, as Wikipedia shows them', () => {
    assert.equal(cellText('<ul class="cslist"><li><a>Mount Everest</a></li><li>Sagarmatha</li></ul>'),
      'Mount Everest, Sagarmatha');
  });

  it('collapses whitespace and line breaks', () => {
    assert.equal(cellText('Rome<br/>\n  Italy'), 'Rome Italy');
  });
});

describe('extractTables', () => {
  describe('given the sample Wikipedia page', () => {
    const tables = extractTables(fixture);

    it('keeps only "wikitable" data tables, ignoring notices and navboxes', () => {
      assert.equal(tables.length, 2);
      assert.equal(tables[0].caption, "Women's high jump indoor world record progression");
    });

    it('names each table by its caption, otherwise by the heading of its section', () => {
      assert.deepEqual(tables.map((t) => t.name), ["Women's high jump indoor world record progression", 'Outdoor']);
      assert.deepEqual(tables.map((t) => t.section), ['Indoor', 'Outdoor']);
    });

    it('reads the header row', () => {
      assert.deepEqual(tables[1].headers, ['Mark', 'Athlete', 'Date', 'Venue']);
    });

    it('returns the visible text of each cell', () => {
      assert.deepEqual(tables[1].rows[0], ['1.46 m (4 ft 9+1⁄4 in)', 'Nancy Voorhees (USA)', '20 May 1922', 'Simsbury']);
    });

    it('copies a rowspan cell into the rows it covers so columns stay aligned', () => {
      assert.deepEqual(tables[1].rows[1], ['1.485 m (4 ft 10 in)', 'Elizabeth Stine & Co', '26 May 1923', 'Simsbury']);
    });
  });

  it('expands colspan and joins multi-row headers', () => {
    const html = `<table class="wikitable">
      <tr><th rowspan="2">Year</th><th colspan="2">Height</th></tr>
      <tr><th>m</th><th>ft</th></tr>
      <tr><td>2000</td><td colspan="2">n/a</td></tr></table>`;
    const [table] = extractTables(html);
    assert.deepEqual(table.headers, ['Year', 'Height m', 'Height ft']);
    assert.deepEqual(table.rows, [['2000', 'n/a', 'n/a']]);
  });

  it('leaves a header cell that spans the whole table (a title bar) out of the column names', () => {
    const html = `<table class="wikitable">
      <tr><th colspan="3">vte List of chemical elements</th></tr>
      <tr><th>Z</th><th>Element</th><th>Mass</th></tr>
      <tr><td>1</td><td>Hydrogen</td><td>1.008</td></tr></table>`;
    assert.deepEqual(extractTables(html)[0].headers, ['Z', 'Element', 'Mass']);
  });

    it('ignores tables nested inside a cell and finds wikitables nested in layout tables', () => {
    const html = `<table><tr><td>
      <table class="wikitable"><tr><th>A</th></tr>
        <tr><td>1<table><tr><td>999</td></tr></table></td></tr></table>
    </td></tr></table>`;
    const tables = extractTables(html);
    assert.equal(tables.length, 1);
    assert.deepEqual(tables[0].rows, [['1']]);
  });

  it('pads short rows and skips header-only section rows inside the body', () => {
    const html = `<table class="wikitable"><tr><th>A</th><th>B</th></tr>
      <tr><th colspan="2">1990s</th></tr><tr><td>1</td></tr></table>`;
    assert.deepEqual(extractTables(html)[0].rows, [['1', '']]);
  });

  it('reads cells and headers whose attributes contain ">"', () => {
    const html = `<table class="wikitable" data-mw='{"x":"a>b"}'>
      <tr><th data-mw='{"html":"<span>January</span>"}'>Jan</th></tr>
      <tr><td data-mw='{"y":">"}'>11.2</td></tr></table>`;
    const [table] = extractTables(html);
    assert.deepEqual(table.headers, ['Jan']);
    assert.deepEqual(table.rows, [['11.2']]);
  });

  it('ignores headings without an id (the skin\'s "Contents") and falls back to "Table N"', () => {
    const html = `<h2>Contents</h2><table class="wikitable"><tr><th>A</th></tr><tr><td>1</td></tr></table>`;
    const [table] = extractTables(html);
    assert.equal(table.section, '');
    assert.equal(table.name, 'Table 1');
  });

  it('reads old-style headings and drops their "[edit]" link', () => {
    const html = `<h2><span class="mw-headline" id="Results">Results</span><span class="mw-editsection">[edit]</span></h2>
      <table class="wikitable"><tr><th>A</th></tr><tr><td>1</td></tr></table>`;
    assert.equal(extractTables(html)[0].name, 'Results');
  });

  it('marks the columns made of row headers (<th scope="row">)', () => {
    const html = `<table class="wikitable"><tr><th>Rank</th><th>Name</th><th>Revenue</th></tr>
      <tr><th scope="row">1</th><td>Amazon</td><td>717</td></tr>
      <tr><th scope="row">2</th><td>Walmart</td><td>681</td></tr></table>`;
    const [table] = extractTables(html);
    assert.deepEqual(table.rowHeaderColumns, [0]);
    assert.deepEqual(table.rows[0], ['1', 'Amazon', '717']);
  });

  it('marks the rows Wikipedia does not rank ("World", territories), keeping them in the table', () => {
    const html = `<table class="wikitable"><tr><th>Location</th><th>Population</th></tr>
      <tr class="static-row-numbers-norank"><td><b>World</b></td><td>8,232,000,000</td></tr>
      <tr><td>India</td><td>1,429,404,000</td></tr>
      <tr class="static-row-numbers-norank"><td>Taiwan</td><td>23,204,000</td></tr></table>`;
    const [table] = extractTables(html);
    assert.equal(table.rows.length, 3);
    assert.deepEqual(table.unrankedRows, [0, 2]);
  });

  it('also marks the rows kept out of sorting: static header rows, "sortbottom" / "sorttop" totals', () => {
    const html = `<table class="wikitable"><tr><th>Country</th><th>GDP</th></tr>
      <tr class="static-row-header " style="font-weight:bold;"><td>World</td><td>117,165,394</td></tr>
      <tr><td>United States</td><td>30,507,217</td></tr>
      <tr class="sortbottom"><td>Total</td><td>1</td></tr>
      <tr class="sorttop"><td>Top</td><td>1</td></tr></table>`;
    assert.deepEqual(extractTables(html)[0].unrankedRows, [0, 2, 3]);
  });

  it('reads a "not applicable" cell (class="table-na") as empty', () => {
    const html = `<table class="wikitable"><tr><th>GDP</th></tr>
      <tr><td class="table-na" style="background:#ececec">—<span>N/a</span></td></tr></table>`;
    assert.deepEqual(extractTables(html)[0].rows, [['']]);
  });

  it('returns nothing for a page without data tables or with empty tables', () => {
    assert.deepEqual(extractTables('<p>no tables</p>'), []);
    assert.deepEqual(extractTables('<table class="wikitable"><tr><th>A</th></tr></table>'), []);
  });
});
