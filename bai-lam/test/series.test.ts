import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UserError } from '../src/errors.ts';
import type { Table } from '../src/html.ts';
import { buildSeries, describeTables } from '../src/series.ts';

const table = (headers: string[], rows: string[][], extra: Partial<Table> = {}): Table => ({
  name: 'T', caption: '', section: '', headers, rows, rowHeaderColumns: [], unrankedRows: [], ...extra,
});

const ranking = table(['Rank', 'Country', 'Population'], [
  ['1', 'India', '1,428,627,663'],
  ['2', 'China', '1,425,671,352'],
  ['3', 'Unknown', '—'],
], { name: 'Ranking', caption: 'Ranking' });

describe('describeTables', () => {
  it('lists every table in page order with its name, size and numeric columns', () => {
    const text = table(['A'], [['x'], ['y']], { name: 'Notes' });
    assert.deepEqual(describeTables([ranking, text]), [
      { index: 1, name: 'Ranking', section: '', rowCount: 3,
        columns: [{ index: 0, name: 'Rank' }, { index: 2, name: 'Population' }], defaultColumn: 2 },
      { index: 2, name: 'Notes', section: '', rowCount: 2, columns: [], defaultColumn: null },
    ]);
  });

  it('never offers a column of row headers (<th scope="row">), even a numeric one', () => {
    const companies = table(['Ranks', 'Name', 'Revenue'], [['1', 'Amazon', '717'], ['2', 'Walmart', '681']],
      { rowHeaderColumns: [0] });
    assert.deepEqual(describeTables([companies])[0].columns, [{ index: 2, name: 'Revenue' }]);
  });

  it('does not suggest a column that only counts the rows, whatever its header', () => {
    const elements = table(['Z', 'Symbol', 'Mass'], [['1', 'H', '1.008'], ['2', 'He', '4.0026'], ['3', 'Li', '6.94']]);
    assert.equal(describeTables([elements])[0].defaultColumn, 2);
    const unnamed = table(['Column 1', 'Name', 'Height'], [['1', 'A', '828'], ['2', 'B', '679']]);
    assert.equal(describeTables([unnamed])[0].defaultColumn, 2);
  });

  it('suggests a rank-like column only when it is the only numeric one', () => {
    const onlyYear = table(['Year', 'Winner'], [['2001', 'A'], ['2002', 'B']]);
    assert.equal(describeTables([onlyYear])[0].defaultColumn, 0);
  });
});

describe('buildSeries', () => {
  it('plots the chosen column, keeping each value\'s table row', () => {
    const series = buildSeries(ranking, 2, 'Page');
    assert.equal(series.columnName, 'Population');
    assert.deepEqual(series.points, [
      { label: 'India', value: 1428627663, row: 1 },
      { label: 'China', value: 1425671352, row: 2 },
    ]);
    assert.equal(series.skippedRows, 1);
    assert.equal(series.rowCount, 3);
  });

  it('labels points with the row-header column when it is text', () => {
    const artists = table(['Artist', 'Sales'], [['The Beatles', '600'], ['Elvis', '500']], { rowHeaderColumns: [0] });
    assert.deepEqual(buildSeries(artists, 1, 'P').points.map((p) => p.label), ['The Beatles', 'Elvis']);
  });

  describe('a total row ("World")', () => {
    // World and Taiwan are both "not ranked" on Wikipedia; only World is the total of the others.
    const countries = table(['Location', 'Population', '% of world'], [
      ['World', '3,000,000,000', '100%'],
      ['India', '1,429,404,000', '48%'],
      ['China', '1,404,890,000', '47%'],
      ['Taiwan', '23,204,000', '0.8%'],
    ], { unrankedRows: [0, 3] });

    it('is left out and named, in every column where it is the sum of the other rows (±10 %)', () => {
      for (const col of [1, 2]) {
        const series = buildSeries(countries, col, 'P');
        assert.deepEqual(series.summaryRows, ['World']);
        assert.equal(series.points.length, 3);
        assert.deepEqual(series.points.map((p) => p.label), ['India', 'China', 'Taiwan']);
      }
    });

    it('keeps a row that is only "not ranked" (a territory such as Taiwan)', () => {
      const series = buildSeries(countries, 1, 'P');
      assert.ok(series.points.some((p) => p.label === 'Taiwan' && p.value === 23_204_000));
      assert.deepEqual(series.xAxis.labels, ['India', 'China', 'Taiwan']);
    });

    it('keeps a "not ranked" row that is not the sum of the others', () => {
      const notATotal = { ...countries, unrankedRows: [3] };
      assert.equal(buildSeries(notATotal, 1, 'P').points.length, 4);
    });
  });

  it('labels the X axis with the date of each row when the table has a date column', () => {
    const records = table(['Mark', 'Athlete', 'Date'],
      [['1.46 m', 'Nancy', '20 May 1922'], ['—', 'Elizabeth', '26 May 1923'], ['1.5 m', 'Sophie', '6 August 1923']]);
    // Every row keeps its label, even the one without a value.
    assert.deepEqual(buildSeries(records, 0, 'P').xAxis,
      { title: 'Date', labels: ['20 May 1922', '26 May 1923', '6 August 1923'] });
  });

  it('labels with names, not dates, when the rows are not in date order (a ranking)', () => {
    const buildings = table(['Name', 'Height', 'Year'], [['Burj Khalifa', '828', '2010'], ['Shanghai Tower', '632', '2015'], ['Taipei 101', '508', '2004']]);
    assert.deepEqual(buildSeries(buildings, 1, 'P').xAxis.title, 'Name');
  });

  it('does not use a rank written "1.", "2." to name the rows', () => {
    const rivers = table(['Rank', 'River', 'Length'], [['1.', 'Nile', '6,650'], ['2.', 'Amazon', '6,400']]);
    assert.deepEqual(buildSeries(rivers, 2, 'P').xAxis.labels, ['Nile', 'Amazon']);
  });

  it('labels the X axis with the name of each row when there is no date column', () => {
    assert.deepEqual(buildSeries(ranking, 2, 'P').xAxis,
      { title: 'Country', labels: ['India', 'China', 'Unknown'] });
  });

  it('falls back to row numbers when no other column can name the rows', () => {
    const numbers = table(['A', 'B'], [['1.5', '7.5'], ['2.5', '8.5']]);
    assert.deepEqual(buildSeries(numbers, 1, 'P').xAxis, { title: 'Row', labels: ['1', '2'] });
  });

  it('skips a value written in another unit and counts it as skipped', () => {
    const heights = table(['Name', 'Height'], [['a', '1.5 m'], ['b', '1.6 m'], ['c', '1.7 m'], ['d', '1.8 m'], ['e', '6 ft']]);
    const series = buildSeries(heights, 1, 'P');
    assert.deepEqual(series.points.map((p) => p.value), [1.5, 1.6, 1.7, 1.8]);
    assert.equal(series.skippedRows, 1);
  });

  it('uses the caption as title, otherwise the article title', () => {
    assert.equal(buildSeries(ranking, 2, 'Page').title, 'Ranking');
    assert.equal(buildSeries({ ...ranking, caption: '' }, 2, 'My Page').title, 'My Page');
  });

  it('refuses a column that is missing, not numeric or a row header', () => {
    assert.throws(() => buildSeries(ranking, 9, 'P'), UserError);
    assert.throws(() => buildSeries(ranking, 1, 'P'), /not numeric/);
    assert.throws(() => buildSeries({ ...ranking, rowHeaderColumns: [0] }, 0, 'P'), /not numeric/);
  });
});
