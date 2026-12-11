import { UserError } from './errors.ts';

const TIMEOUT_MS = 15_000;
// Wikipedia asks automated clients to identify themselves with a User-Agent.
const USER_AGENT = 'wiki-table-plotter/1.0 (coding challenge)';

/** Accepts only article URLs such as https://en.wikipedia.org/wiki/Some_Page (any language / mobile). */
export function parseWikipediaUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new UserError(`Not a valid URL: "${input}"`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new UserError(`Only http(s) URLs are supported: "${input}"`);
  }
  if (!url.hostname.endsWith('.wikipedia.org')) {
    throw new UserError(`Not a Wikipedia URL: "${input}"`);
  }
  if (!url.pathname.startsWith('/wiki/') || url.pathname.length <= '/wiki/'.length) {
    throw new UserError(`Not a Wikipedia article URL (expected /wiki/<Title>): "${input}"`);
  }
  // "?action=edit", "?action=history" and "?diff=" show an editor or a list of changes, not the article.
  const action = url.searchParams.get('action');
  if ((action !== null && action !== 'view') || url.searchParams.has('diff')) {
    throw new UserError(`Not a Wikipedia article URL (edit, history or diff page): "${input}"`);
  }
  return url;
}

/** Article title from the URL, used as chart title when the table has no caption. */
export function titleFromUrl(url: URL): string {
  const raw = url.pathname.slice('/wiki/'.length);
  try {
    return decodeURIComponent(raw).replace(/_/g, ' ');
  } catch {
    return raw.replace(/_/g, ' ');
  }
}

export async function fetchHtml(url: URL): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new UserError(`Could not download ${url.href}: ${(error as Error).message}`);
  }
  if (!response.ok) {
    throw new UserError(`Could not download ${url.href}: HTTP ${response.status}`);
  }
  return response.text();
}
