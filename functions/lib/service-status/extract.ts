import type { PageSignals } from './classify';

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  rsquo: '’',
  lsquo: '‘',
  hellip: '…',
};

function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (match, code: string) => {
      if (code[0] === '#') {
        const value =
          code[1] === 'x' || code[1] === 'X'
            ? parseInt(code.slice(2), 16)
            : parseInt(code.slice(1), 10);
        return Number.isFinite(value) && value > 0 && value <= 0x10ffff
          ? String.fromCodePoint(value)
          : match;
      }
      return NAMED_ENTITIES[code.toLowerCase()] ?? match;
    }
  );
}

function toText(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pull the few parts of a page that say what it is. This is a small,
 * forgiving extractor for status checks, not an HTML parser: it only needs
 * the title, headings and how much visible text the page has.
 */
export function extractPageSignals(html: string): PageSignals {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ');

  const title = toText(
    cleaned.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1] ?? ''
  );

  const ogTag = cleaned.match(
    /<meta\b[^>]*\bproperty\s*=\s*["']og:title["'][^>]*>/i
  )?.[0];
  const ogTitle = ogTag
    ? toText(ogTag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1] ?? '')
    : '';

  const headings: string[] = [];
  for (const match of cleaned.matchAll(
    /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi
  )) {
    const text = toText(match[2]);
    if (text) headings.push(text);
    if (headings.length >= 20) break;
  }

  const body = cleaned.match(/<body\b[^>]*>([\s\S]*)/i)?.[1] ?? cleaned;
  const text = toText(body.replace(/<head\b[\s\S]*?<\/head\s*>/i, ' '));

  return { title, ogTitle, headings, text };
}
