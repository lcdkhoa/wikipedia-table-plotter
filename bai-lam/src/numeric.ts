/**
 * Decides whether a cell / a column is numeric.
 *
 * A cell is numeric when, after removing footnotes "[1]" and parenthesised
 * conversions "(4 ft 9 in)", it is a single number optionally followed by a
 * short unit or scale: "1.46 m", "12,345", "−3.5", "45%", "$1,200", "$900 million". Text that merely
 * starts with a number ("17 June 1922", "1990–1995") is NOT numeric.
 */

/** [currency] number [unit or scale]: "1.46 m", "$1,200", "US$3.4 billion", "12bn". */
const NUMBER_WITH_UNIT =
  /^(?:[A-Z]{1,3}(?=[$€£¥]))?([$€£¥])?\s*([-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|[-+]?\.\d+)\s*(%|[a-z]+\.?)?$/i;

/** Words that give the scale of a number: "$900 million" is 900,000,000. */
const SCALE_WORDS: Record<string, number> = {
  thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12, mn: 1e6, bn: 1e9, k: 1e3,
};

/** A single letter is a scale only after a currency symbol ("£5m"); alone, "5 m" is five metres. */
const CURRENCY_SCALE_LETTERS: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 };

/** Without a currency these could be a scale or a unit ("3.5 M"): not read, rather than guessed. */
const AMBIGUOUS_SUFFIX = /^[MBT]$|^b$/;

/** Longest ordinary unit ("km", "kg", "mph"); longer words make a name such as "50 Cent". */
const MAX_UNIT_LENGTH = 3;

/** Units written in full, read as their short form so "8,849 metres" and "8,611 m" share a unit. */
const UNIT_WORDS: Record<string, string> = {
  metre: 'm', metres: 'm', meter: 'm', meters: 'm',
  kilometre: 'km', kilometres: 'km', kilometer: 'km', kilometers: 'km',
  foot: 'ft', feet: 'ft', inch: 'in', inches: 'in', mile: 'mi', miles: 'mi',
  second: 's', seconds: 's', minute: 'min', minutes: 'min', hour: 'h', hours: 'h',
  gram: 'g', grams: 'g', kilogram: 'kg', kilograms: 'kg', tonne: 't', tonnes: 't',
  pound: 'lb', pounds: 'lb', litre: 'l', litres: 'l', liter: 'l', liters: 'l', percent: '%',
};

/** Thousands grouped with points ("3.782.202") or a decimal comma after them ("1.234,5"). */
const EUROPEAN_NUMBER = /\d\.\d{3}\.\d{3}(?!\d)|\d\.\d{3},\d/;

export interface Cell {
  value: number;
  /** Currency symbol + unit, e.g. "m", "$", "%", or "" when the number stands alone. */
  unit: string;
}

/** Placeholders Wikipedia uses for "no value". */
const BLANK = /^(?:|[-–—?]+|n\/?a|tbd|unknown)$/i;

/** Columns that are numeric but only number / order the rows; plotting them is pointless. */
const INDEX_LIKE_HEADER = /^(?:#|no\.?|nr\.?|number|rank|pos\.?|position|ref\.?|refs?\.?|year|season)$/i;

/** Share of non-blank cells that must parse for a column to count as numeric. */
export const NUMERIC_RATIO = 0.8;

function normalise(raw: string): string {
  return raw
    .replace(/\[[^\]]*\]/g, '') // footnotes: [1], [a], [note 2]
    .replace(/\([^)]*\)/g, '') // conversions / remarks in brackets
    .replace(/−/g, '-') // Unicode minus sign used by Wikipedia
    .replace(/[*†‡§#]+$/, '') // trailing markers: * † ‡ § #
    .trim()
    .replace(/(\d)\.$/, '$1'); // a rank written "1." is the number 1
}

export function isBlank(raw: string): boolean {
  return BLANK.test(normalise(raw));
}

/** Reads one cell as a number and its unit, or null when the cell is not exactly one number. */
export function parseCell(raw: string): Cell | null {
  const match = normalise(raw).match(NUMBER_WITH_UNIT);
  if (!match) return null;
  const [, currency = '', digits, suffix = ''] = match;
  const word = suffix.replace(/\.$/, '');
  let value = Number(digits.replace(/,/g, ''));
  let unit = UNIT_WORDS[word.toLowerCase()] ?? word;

  const scale = SCALE_WORDS[word.toLowerCase()] ?? (currency ? CURRENCY_SCALE_LETTERS[word.toLowerCase()] : undefined);
  if (scale !== undefined && (word !== 'K' || currency)) {
    // "K" alone is kelvin; "5k" and "$5K" are thousands.
    value *= scale;
    unit = '';
  } else if (AMBIGUOUS_SUFFIX.test(word) || unit.length > MAX_UNIT_LENGTH) {
    return null;
  }
  return { value, unit: currency + unit.toLowerCase() };
}

export function parseNumber(raw: string): number | null {
  return parseCell(raw)?.value ?? null;
}

/**
 * The value of every cell of one column, or null where there is none to plot.
 * All plotted values must share one unit: a cell in another unit ("6 ft" among
 * metres, "€" among "$") is not converted but left out. When no unit is the most
 * common one, every cell with a unit is left out. A column written the European
 * way ("3.782.202") is not read at all, since its "562.764" means 562,764.
 */
export function readColumn(values: string[]): Array<number | null> {
  if (values.some((value) => EUROPEAN_NUMBER.test(normalise(value)))) return values.map(() => null);

  const cells = values.map(parseCell);
  const counts = new Map<string, number>();
  for (const cell of cells) if (cell?.unit) counts.set(cell.unit, (counts.get(cell.unit) ?? 0) + 1);
  const [first, second] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const mainUnit = first && (!second || first[1] > second[1]) ? first[0] : undefined;

  return cells.map((cell) => (cell && (cell.unit === '' || cell.unit === mainUnit) ? cell.value : null));
}

export function isNumericColumn(values: string[]): boolean {
  const filled = values.filter((value) => !isBlank(value)).length;
  const parsed = readColumn(values).filter((value) => value !== null).length;
  return parsed >= 2 && parsed / filled >= NUMERIC_RATIO;
}

/**
 * A column that only counts the rows (a rank, a running number, an atomic number):
 * whole numbers that start at 1, never go down, and never run ahead of their row
 * (1, 2, 2, 4 fits: a tie). Plotting it draws the same rising line for every table.
 * It is recognised by its values, because its header may be anything ("Z", "", "Ranks").
 */
export function isCounterColumn(values: string[]): boolean {
  const numbers = readColumn(values)
    .map((value, i) => ({ value, row: i + 1 }))
    .filter((cell): cell is { value: number; row: number } => cell.value !== null);
  return (
    numbers.length >= 2 &&
    numbers[0].value === 1 &&
    numbers.every(({ value, row }, i) => Number.isInteger(value) && value <= row && (i === 0 || value >= numbers[i - 1].value))
  );
}

/** A year between 1000 and 2099 standing on its own ("1922", "20 May 1922"), not part of a bigger number. */
const YEAR = /(?<![\d.,])(?:1\d{3}|20\d{2})(?![\d]|[.,]\d)/;

/**
 * A column of dates or years ("20 May 1922", "1922", "1922–1925"). It is only
 * used to label the rows on the X axis: its text is shown as written, never
 * turned into a time, so an unusual or ambiguous date cannot be misplaced.
 */
export function isDateLikeColumn(values: string[]): boolean {
  const filled = values.filter((value) => !isBlank(value));
  const dated = filled.filter((value) => YEAR.test(normalise(value))).length;
  return dated >= 2 && dated / filled.length >= NUMERIC_RATIO;
}

/**
 * Dates that never go back in time, judged by their year: the rows are in date
 * order, as in a record progression. A ranking that merely has a date column
 * ("Year built", "Date of estimate") fails, so its dates are not used as labels.
 */
export function isChronological(values: string[]): boolean {
  const years = values
    .map((value) => normalise(value).match(YEAR)?.[0])
    .filter((year): year is string => year !== undefined)
    .map(Number);
  return years.length >= 2 && years.every((year, i) => i === 0 || year >= years[i - 1]);
}

export function isIndexLikeHeader(header: string): boolean {
  // Only footnotes are removed: normalise() would strip a lone "#" header as a marker.
  return INDEX_LIKE_HEADER.test(header.replace(/\[[^\]]*\]/g, '').trim());
}
