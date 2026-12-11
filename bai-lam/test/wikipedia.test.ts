import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UserError } from '../src/errors.ts';
import { parseWikipediaUrl, titleFromUrl } from '../src/wikipedia.ts';

describe('parseWikipediaUrl', () => {
  const valid = [
    'https://en.wikipedia.org/wiki/Women%27s_high_jump_world_record_progression',
    'https://en.m.wikipedia.org/wiki/Tokyo',
    'http://de.wikipedia.org/wiki/Berlin#Bev%C3%B6lkerung',
    'https://en.wikipedia.org/wiki/Tokyo?action=view',
  ];
  for (const url of valid) {
    it(`accepts ${url}`, () => assert.ok(parseWikipediaUrl(url)));
  }

  const invalid = [
    'not a url',
    'ftp://en.wikipedia.org/wiki/X',
    'https://example.com/wiki/X',
    'https://wikipedia.org.evil.com/wiki/X',
    'https://en.wikipedia.org/w/index.php?title=X',
    'https://en.wikipedia.org/wiki/',
    'https://en.wikipedia.org/wiki/Tokyo?action=edit',
    'https://en.wikipedia.org/wiki/Tokyo?action=history',
    'https://en.wikipedia.org/wiki/Tokyo?diff=123&oldid=122',
  ];
  for (const url of invalid) {
    it(`rejects ${url}`, () => assert.throws(() => parseWikipediaUrl(url), UserError));
  }
});

describe('titleFromUrl', () => {
  it('decodes the article title', () => {
    const url = new URL('https://en.wikipedia.org/wiki/Women%27s_high_jump');
    assert.equal(titleFromUrl(url), "Women's high jump");
  });
});
