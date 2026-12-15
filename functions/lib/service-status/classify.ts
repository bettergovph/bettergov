/**
 * Decide whether a government service is up, under maintenance or down from
 * one HTTP check. Government sites often answer a maintenance page with
 * HTTP 200 (ORUS did on 2026-12-03), so the page's own words decide as much
 * as the status code. A site that blocks automated checks is "unsupported",
 * never "down".
 */

export type ServiceState =
  | 'operational'
  | 'maintenance'
  | 'degraded'
  | 'down'
  | 'unsupported';

export interface PageSignals {
  title: string;
  ogTitle: string;
  headings: string[];
  /** Visible text with markup, scripts and styles removed. */
  text: string;
}

export type NetworkErrorKind =
  | 'dns'
  | 'tls'
  | 'timeout'
  | 'connection'
  | 'too_many_redirects'
  | 'other';

export type Observation =
  | {
      kind: 'response';
      httpStatus: number;
      responseMs: number;
      finalUrl: string;
      /** Every Location the check followed, in order. */
      redirects: string[];
      retryAfter: string | null;
      page: PageSignals;
    }
  | {
      kind: 'error';
      responseMs: number;
      finalUrl: string;
      redirects: string[];
      errorKind: NetworkErrorKind;
    };

export interface Classification {
  state: ServiceState;
  reason: string;
  /** Failures in a row, including this one. Resets on any non-failure. */
  consecutiveFailures: number;
}

/** A 2xx answer slower than this is reported as slow. */
export const SLOW_MS = 8_000;
/**
 * Visible text shorter than this is a "short page": body text may decide.
 * Real maintenance pages are tiny (ORUS ~200 characters, eFOI ~570). DBP's
 * ordinary pages (~3,000+) carry a ticker of old advisories such as
 * "System Maintenance (November 20)", which must not count.
 */
export const SHORT_PAGE_CHARS = 1_500;
/** Failures in a row before a service is shown as down. */
export const FAILURES_BEFORE_DOWN = 2;

const MAINTENANCE_PHRASES: RegExp[] = [
  /\bunder\s+(?:scheduled\s+|system\s+|site\s+|emergency\s+|routine\s+)?maintenance\b/i,
  /\bundergoing\s+(?:an?\s+)?(?:scheduled\s+|system\s+|routine\s+|emergency\s+|planned\s+)?(?:maintenance|upgrade|optimi[sz]ation)\b/i,
  /\b(?:down|offline|closed)\s+for\s+(?:scheduled\s+|system\s+|planned\s+)?maintenance\b/i,
  /\b(?:scheduled|planned|system|emergency|temporary)\s+maintenance\b/i,
  /\bmaintenance\s+(?:mode|in\s+progress|is\s+ongoing|ongoing|notice|advisory|window)\b/i,
  /\btemporarily\s+(?:unavailable|down|offline|inaccessible|suspended)\b/i,
  /\bsystem\s+(?:upgrade|optimi[sz]ation)\b/i,
  /\bwe(?:'|’)?ll\s+be\s+(?:right\s+)?back\b/i,
  /\bbe\s+right\s+back\b/i,
  // "is" is required: a bare "Service Unavailable" is the stock 503 page
  // (Apache, nginx), which says nothing about maintenance.
  /\b(?:site|system|portal|service)\s+is\s+(?:currently\s+)?(?:down|offline|unavailable)\b/i,
  // Filipino
  /\bpansamantalang\s+(?:hindi|sarado|nakasara|ihihinto|itinigil)\b/i,
  /\bisinasailalim\s+sa\s+(?:maintenance|pagsasaayos)\b/i,
  /\bkasalukuyang\s+(?:isinasaayos|nasa\s+maintenance)\b/i,
];

/** A title or heading that is just the word, e.g. "Maintenance" or "BIR | Maintenance". */
const BARE_MAINTENANCE =
  /(?:^|[|\-–—:]\s*)(?:site\s+)?maintenance\s*(?:[|\-–—:]|$)/i;

const MAINTENANCE_PATH =
  /(?:^|[/_.-])(?:maintenance|maint|offline|unavailable|sorry)(?:[/_.-]|$)/i;

/**
 * Hosting placeholders for an app that has been stopped or suspended. These
 * mean the service is off, whatever status code comes with them (Azure
 * answers its stopped-app page with HTTP 403).
 */
const STOPPED_APP_TITLES =
  /^(?:web app - unavailable|error 403 - this web app is stopped\.?|account suspended|site not found)$/i;

/** Pages that bot-protection services show instead of the site. */
const CHALLENGE_MARKERS: RegExp[] = [
  /^just a moment\.{0,3}$/i,
  /attention required!?\s*\|\s*cloudflare/i,
  /checking (?:if the site connection is secure|your browser)/i,
  /\bcf-chl-|challenge-platform/i,
  /\baws ?waf\b|awswaf/i,
  /^access denied$/i,
  /the requested url was rejected/i,
  /incapsula incident|_incapsula_resource/i,
  /^request rejected$/i,
];

const BLOCKED_STATUS = new Set([401, 403, 407, 429, 451]);

function matchedPhrase(text: string): string | null {
  for (const pattern of MAINTENANCE_PHRASES) {
    const match = text.match(pattern);
    if (match) return match[0];
  }
  return null;
}

function quote(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 80 ? `${clean.slice(0, 77)}…` : clean;
}

/** Where on the page a maintenance notice shows, if anywhere. */
export function findMaintenanceNotice(page: PageSignals): string | null {
  for (const [label, value] of [
    ['Page title', page.title],
    ['Page title', page.ogTitle],
  ] as const) {
    if (value && (matchedPhrase(value) || BARE_MAINTENANCE.test(value))) {
      return `${label} says “${quote(value)}”`;
    }
  }
  for (const heading of page.headings) {
    if (matchedPhrase(heading) || BARE_MAINTENANCE.test(heading.trim())) {
      return `Page heading says “${quote(heading)}”`;
    }
  }
  // Long pages mention "maintenance" for other reasons (road maintenance,
  // maintenance permits), so body text only counts on a short page.
  if (page.text.length < SHORT_PAGE_CHARS) {
    const phrase = matchedPhrase(page.text);
    if (phrase) return `Page says “${quote(phrase)}”`;
  }
  return null;
}

export function isChallengePage(page: PageSignals): boolean {
  const candidates = [page.title, page.ogTitle, ...page.headings].map(value =>
    value.trim()
  );
  if (
    candidates.some(value =>
      CHALLENGE_MARKERS.some(pattern => pattern.test(value))
    )
  ) {
    return true;
  }
  return (
    page.text.length < SHORT_PAGE_CHARS &&
    CHALLENGE_MARKERS.slice(1).some(pattern => pattern.test(page.text))
  );
}

function maintenanceRedirect(redirects: string[]): string | null {
  for (const location of redirects) {
    try {
      const { pathname } = new URL(location);
      if (MAINTENANCE_PATH.test(pathname)) return location;
    } catch {
      // Unparseable Location: not evidence either way.
    }
  }
  return null;
}

const ERROR_REASONS: Record<NetworkErrorKind, string> = {
  dns: 'The address could not be found (DNS error)',
  // Several government sites (BIR eFPS, PHIVOLCS) send an incomplete
  // certificate chain: browsers repair it, strict server clients refuse it.
  // That is not proof the site is down, so it is reported as unsupported.
  tls: 'Our checker could not make a secure connection, often because the site’s security certificate is incomplete. It may still open in your browser',
  timeout: 'The site did not answer within 15 seconds',
  connection: 'The site refused or dropped the connection',
  too_many_redirects: 'The site redirected too many times',
  other: 'The site could not be reached',
};

function failure(reason: string, previousFailures: number): Classification {
  const consecutiveFailures = previousFailures + 1;
  if (consecutiveFailures >= FAILURES_BEFORE_DOWN) {
    return { state: 'down', reason, consecutiveFailures };
  }
  return {
    state: 'degraded',
    reason: `${reason}. Checking again before marking it down.`,
    consecutiveFailures,
  };
}

const ok = (state: ServiceState, reason: string): Classification => ({
  state,
  reason,
  consecutiveFailures: 0,
});

/**
 * @param previousFailures failures in a row before this check, from the
 *   last stored result for the same URL.
 */
export function classify(
  observation: Observation,
  previousFailures = 0
): Classification {
  const viaMaintenancePath = maintenanceRedirect(observation.redirects);
  if (viaMaintenancePath) {
    return ok(
      'maintenance',
      `Redirects to a maintenance page (${quote(viaMaintenancePath)})`
    );
  }

  if (observation.kind === 'error') {
    if (
      observation.errorKind === 'too_many_redirects' ||
      observation.errorKind === 'tls'
    ) {
      return ok('unsupported', ERROR_REASONS[observation.errorKind]);
    }
    return failure(ERROR_REASONS[observation.errorKind], previousFailures);
  }

  const { httpStatus: status, page, responseMs } = observation;

  if (STOPPED_APP_TITLES.test(page.title.trim())) {
    return failure(
      `The site shows its host’s “${quote(page.title)}” page: the app is stopped (HTTP ${status})`,
      previousFailures
    );
  }

  if (isChallengePage(page)) {
    return ok(
      'unsupported',
      'The site shows a bot-protection page to automated checks, so status checks aren’t supported for it'
    );
  }

  if (BLOCKED_STATUS.has(status)) {
    return ok(
      'unsupported',
      `The site blocks automated checks (HTTP ${status}), so status checks aren’t supported for it`
    );
  }

  // Before the page text: a missing page's template still carries the site's
  // advisories (DBP's 404 page lists an old "System Maintenance" notice).
  if (status === 404 || status === 410) {
    return failure(
      `The page was not found (HTTP ${status}); the link may have moved`,
      previousFailures
    );
  }

  const notice = findMaintenanceNotice(page);
  if (notice) return ok('maintenance', notice);

  if (status === 503 && observation.retryAfter) {
    return ok(
      'maintenance',
      `The site says it is temporarily unavailable (HTTP 503, retry after ${quote(observation.retryAfter)})`
    );
  }

  if (status === 202 && page.text.trim().length === 0) {
    return ok(
      'unsupported',
      'The site answered with an empty challenge page (HTTP 202), so status checks aren’t supported for it'
    );
  }

  if (status >= 500) {
    // Cloudflare answers a Worker's failed subrequest with these codes.
    if (status === 525 || status === 526) {
      return ok('unsupported', ERROR_REASONS.tls);
    }
    const edgeReason: Record<number, string> = {
      522: ERROR_REASONS.timeout,
      524: ERROR_REASONS.timeout,
      523: ERROR_REASONS.connection,
      530: ERROR_REASONS.dns,
    };
    return failure(
      edgeReason[status] ?? `The site returned a server error (HTTP ${status})`,
      previousFailures
    );
  }

  if (status >= 400) {
    return ok(
      'unsupported',
      `Unexpected answer from the site (HTTP ${status})`
    );
  }

  if (status >= 300) {
    return ok('unsupported', ERROR_REASONS.too_many_redirects);
  }

  if (responseMs > SLOW_MS) {
    return ok(
      'degraded',
      `Responded slowly (${(responseMs / 1000).toFixed(1)} s)`
    );
  }

  return ok('operational', `Responded normally (HTTP ${status})`);
}
