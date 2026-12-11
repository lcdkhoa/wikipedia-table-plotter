import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isChronological, isCounterColumn, isDateLikeColumn, isIndexLikeHeader, isNumericColumn, parseNumber, readColumn } from '../src/numeric.ts';

describe('parseNumber', () => {
  const numeric: Array<[string, number]> = [
    ['42', 42],
    ['1.46 m (4 ft 9+1⁄4 in)', 1.46],
    ['2.09 m[12]', 2.09],
    ['12,345', 12345],
    ['−3.5', -3.5],
    ['45%', 45],
    ['$1,200', 1200],
    ['7.5 km', 7.5],
    ['1.80*', 1.8],
    ['.5', 0.5],
    ['5 m', 5], // metres, not millions
    // A scale word or suffix multiplies the number instead of being dropped as a "unit".
    ['$900 million', 900e6],
    ['US$3.4 billion', 3.4e9],
    ['12bn', 12e9],
    ['£5m', 5e6], // a single letter is a scale only after a currency symbol
    ['$1.2B', 1.2e9],
    ['5k', 5000],
    // A unit written in full is read like its short form.
    ['8,849 metres (29,032 ft)', 8849],
    ['5 feet', 5],
    ['26.2 miles', 26.2],
    ['1.', 1], // a rank written with a full stop
  ];
  for (const [input, expected] of numeric) {
    it(`reads "${input}" as ${expected}`, () => assert.equal(parseNumber(input), expected));
  }

  // "3.5 M" / "7 B" could be millions, billions or a unit: guessing could plot a wrong point.
  const notNumeric = ['', 'Nancy Voorhees', '20 May 1922', '1990–1995', '4 ft 9 in', '1.2.3', '12,34', 'n/a', '3.5 M', '7 B', '2 Fast 2 Furious', '432 Park'];
  for (const input of notNumeric) {
    it(`rejects "${input}"`, () => assert.equal(parseNumber(input), null));
  }
});

describe('isNumericColumn', () => {
  it('accepts a column where every value is a number', () => {
    assert.equal(isNumericColumn(['1.46 m', '1.48 m', '1.52 m']), true);
  });

  it('ignores blank placeholders such as "—" and "n/a"', () => {
    assert.equal(isNumericColumn(['1', '—', '', 'n/a', '2']), true);
  });

  it('tolerates a few odd values (at least 80% must be numbers)', () => {
    assert.equal(isNumericColumn(['1', '2', '3', '4', 'unofficial']), true);
    assert.equal(isNumericColumn(['1', '2', 'x', 'y']), false);
  });

  it('needs at least two numbers to draw a line', () => {
    assert.equal(isNumericColumn(['1', '', '']), false);
  });

  it('rejects text and date columns', () => {
    assert.equal(isNumericColumn(['20 May 1922', '26 May 1923']), false);
  });
});

describe('readColumn', () => {
  it('reads every cell of a column that uses one unit', () => {
    assert.deepEqual(readColumn(['1.46 m', '1.5 m', '', '1.52']), [1.46, 1.5, null, 1.52]);
  });

  it('skips cells written in another unit instead of mixing units on one axis', () => {
    assert.deepEqual(readColumn(['1.5 m', '2 m', '6 ft']), [1.5, 2, null]);
    assert.deepEqual(readColumn(['$1', '€2', '$3']), [1, null, 3]);
  });

  it('reads nothing with a unit when two units are equally common', () => {
    assert.deepEqual(readColumn(['1 m', '2 ft', '3']), [null, null, 3]);
  });

  it('treats a scale as part of the number, not as another unit', () => {
    assert.deepEqual(readColumn(['$5m', '$500,000']), [5e6, 5e5]);
  });

  it('treats a unit and its full name as the same unit', () => {
    assert.deepEqual(readColumn(['8,849 metres', '8,611 m']), [8849, 8611]);
  });

  it('reads nothing from a column written the European way (point = thousands)', () => {
    // "562.764" is 562,764 there: reading it as 562.764 would be 1000 times too small.
    assert.deepEqual(readColumn(['562.764', '3.782.202', '1.000']), [null, null, null]);
    assert.equal(isNumericColumn(['562.764', '3.782.202', '1.000']), false);
  });
});

describe('isCounterColumn', () => {
  it('recognises a column that only counts the rows: 1, 2, 3 ... (ties allowed)', () => {
    assert.equal(isCounterColumn(['1', '2', '3', '4']), true);
    assert.equal(isCounterColumn(['1', '2', '2', '4']), true);
    assert.equal(isCounterColumn(['1', '', '3']), true);
  });

  it('does not take measurements for a counter', () => {
    assert.equal(isCounterColumn(['1.46 m', '1.48 m']), false);
    assert.equal(isCounterColumn(['828', '679', '632']), false);
    assert.equal(isCounterColumn(['1', '5', '9']), false); // runs ahead of its row
    assert.equal(isCounterColumn(['3', '2', '1']), false);
  });
});

describe('isDateLikeColumn', () => {
  it('recognises dates and years, which name a moment rather than a quantity', () => {
    assert.equal(isDateLikeColumn(['20 May 1922', '26 May 1923', '']), true);
    assert.equal(isDateLikeColumn(['1922', '1923']), true);
    assert.equal(isDateLikeColumn(['1922–1925', '2019–present']), true);
  });

  it('does not take names, measurements or big numbers for dates', () => {
    assert.equal(isDateLikeColumn(['Nancy Voorhees', 'Rome']), false);
    assert.equal(isDateLikeColumn(['1.46 m', '1.485 m']), false);
    assert.equal(isDateLikeColumn(['1,429,404,000', '8232000000']), false);
  });
});

describe('isChronological', () => {
  it('accepts dates that never go back in time (a progression)', () => {
    assert.equal(isChronological(['20 May 1922', '26 May 1923', '', '7 August 1932', '7 August 1932']), true);
  });

  it('rejects dates in another order (a ranking that merely has a date column)', () => {
    assert.equal(isChronological(['13 Jun 2025', '30 Jun 2026', '1 Jul 2023']), false);
    assert.equal(isChronological(['2010', '2004', '1998']), false);
  });
});

describe('isIndexLikeHeader', () => {
  it('flags row-numbering and year columns', () => {
    for (const header of ['#', 'No.', 'Rank', 'Year', 'Ref.']) assert.equal(isIndexLikeHeader(header), true, header);
  });

  it('does not flag measurement columns', () => {
    assert.equal(isIndexLikeHeader('Mark'), false);
    assert.equal(isIndexLikeHeader('Population'), false);
  });
});
