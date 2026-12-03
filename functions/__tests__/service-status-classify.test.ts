// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  classify,
  SHORT_PAGE_CHARS,
  type Observation,
} from '../lib/service-status/classify';
import { extractPageSignals } from '../lib/service-status/extract';

// Shape of https://orus.bir.gov.ph/ on 2026-12-03: HTTP 200, 2.5 KB.
const ORUS_MAINTENANCE = `<!DOCTYPE html>
<html><head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<meta content="width=device-width, initial-scale=1" name="viewport">
<title>Bureau of Internal Revenue - Under Maintenance</title>
<style>body { background: url(home-bg.png); }</style>
</head><body>
<h1>Under Maintenance</h1>
<h2>Sorry for the inconvenience</h2>
<h3>ORUS is temporarily unavailable<br>due to system optimization activity.</h3>
</body></html>`;

const longPage = (title: string, extra: string) =>
  `<html><head><title>${title}</title></head><body>
  <h1>${title}</h1>
  <p>${'Public works and highways serve every region. '.repeat(
    Math.ceil(SHORT_PAGE_CHARS / 40)
  )}</p>
  <p>${extra}</p></body></html>`;

function response(
  html: string,
  overrides: Partial<Extract<Observation, { kind: 'response' }>> = {}
): Observation {
  return {
    kind: 'response',
    httpStatus: 200,
    responseMs: 400,
    finalUrl: 'https://service.gov.ph/',
    redirects: [],
    retryAfter: null,
    page: extractPageSignals(html),
    ...overrides,
  };
}

const networkError = (
  errorKind: Extract<Observation, { kind: 'error' }>['errorKind']
): Observation => ({
  kind: 'error',
  responseMs: 15_000,
  finalUrl: 'https://service.gov.ph/',
  redirects: [],
  errorKind,
});

describe('extractPageSignals', () => {
  it('reads the title, headings and visible text, skipping styles', () => {
    const page = extractPageSignals(ORUS_MAINTENANCE);
    expect(page.title).toBe('Bureau of Internal Revenue - Under Maintenance');
    expect(page.headings).toEqual([
      'Under Maintenance',
      'Sorry for the inconvenience',
      'ORUS is temporarily unavailable due to system optimization activity.',
    ]);
    expect(page.text).not.toContain('background');
  });

  it('decodes entities and reads og:title', () => {
    const page = extractPageSignals(
      `<head><meta property="og:title" content="DFA &ndash; Site Maintenance"><title>A &amp; B</title></head>`
    );
    expect(page.title).toBe('A & B');
    expect(page.ogTitle).toBe('DFA – Site Maintenance');
  });
});

describe('classify', () => {
  it('reports a 200 maintenance page like ORUS as maintenance', () => {
    const result = classify(response(ORUS_MAINTENANCE));
    expect(result.state).toBe('maintenance');
    expect(result.reason).toContain('Under Maintenance');
  });

  it('finds a maintenance notice that is only in the body of a short page', () => {
    const result = classify(
      response(
        '<html><head><title>LTMS</title></head><body><p>We’ll be back shortly. Thank you!</p></body></html>'
      )
    );
    expect(result.state).toBe('maintenance');
  });

  it('understands Filipino maintenance notices', () => {
    const result = classify(
      response(
        '<title>PhilSys</title><body><p>Pansamantalang hindi magagamit ang serbisyo.</p></body>'
      )
    );
    expect(result.state).toBe('maintenance');
  });

  it('ignores "maintenance" in the body of a normal long page', () => {
    const result = classify(
      response(
        longPage(
          'Department of Public Works and Highways',
          'Report road maintenance concerns. Scheduled maintenance of national roads is listed below.'
        )
      )
    );
    expect(result.state).toBe('operational');
  });

  it('treats a 503 with Retry-After as maintenance', () => {
    const result = classify(
      response('<title>Service Unavailable</title>', {
        httpStatus: 503,
        retryAfter: '3600',
      })
    );
    expect(result.state).toBe('maintenance');
  });

  it('treats a redirect to a maintenance path as maintenance', () => {
    const result = classify(
      response('<title>Notice</title><body>Please come back later.</body>', {
        redirects: ['https://service.gov.ph/maintenance.html'],
      })
    );
    expect(result.state).toBe('maintenance');
  });

  it('never calls a blocked check "down"', () => {
    for (const status of [401, 403, 429]) {
      expect(
        classify(
          response('<title>403 Forbidden</title>', { httpStatus: status })
        ).state
      ).toBe('unverified');
    }
  });

  it('recognises bot-protection challenge pages', () => {
    const result = classify(
      response(
        '<title>Just a moment...</title><body>Checking your browser</body>',
        {
          httpStatus: 503,
        }
      )
    );
    expect(result.state).toBe('unverified');
  });

  it('treats an empty 202 (AWS WAF challenge) as unverified', () => {
    expect(classify(response('', { httpStatus: 202 })).state).toBe(
      'unverified'
    );
  });

  it('marks a site down only after two failures in a row', () => {
    const first = classify(networkError('dns'), 0);
    expect(first.state).toBe('degraded');
    expect(first.consecutiveFailures).toBe(1);

    const second = classify(networkError('dns'), first.consecutiveFailures);
    expect(second.state).toBe('down');
    expect(second.reason).toContain('DNS');
  });

  it('counts server errors and broken links as failures', () => {
    expect(
      classify(response('<title>Error</title>', { httpStatus: 500 }), 1).state
    ).toBe('down');
    expect(
      classify(response('<title>Not Found</title>', { httpStatus: 404 }), 1)
        .state
    ).toBe('down');
  });

  it('resets the failure count when the site answers again', () => {
    const result = classify(response('<title>eGov PH</title>'), 3);
    expect(result).toMatchObject({
      state: 'operational',
      consecutiveFailures: 0,
    });
  });

  it('reports a slow answer as degraded without counting a failure', () => {
    const result = classify(
      response('<title>eGov PH</title>', { responseMs: 9_200 })
    );
    expect(result).toMatchObject({ state: 'degraded', consecutiveFailures: 0 });
    expect(result.reason).toContain('9.2 s');
  });
});
