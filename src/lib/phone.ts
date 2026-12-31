/**
 * Builds the `tel:` link for a phone number as shown on the page, or returns
 * null when there is nothing to call (e.g. "Text LTOHELP to 2600").
 *
 * Display text can hold more than one number's digits. Only the first number is
 * dialed: ranges ("8911-5061 to 65"), extensions ("local 100") and notes
 * ("(24/7 Hotline)") are left out.
 */
export function telHref(display: string): string | null {
  const withoutNotes = display.replace(/\([^)]*[a-z][^)]*\)/gi, '');
  const first = withoutNotes.trim().match(/^\+?[\d\s()-]+/)?.[0] ?? '';
  const number = first.replace(/[^\d+]/g, '');
  return /\d/.test(number) ? `tel:${number}` : null;
}
