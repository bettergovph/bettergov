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

// Cases seen on real service URLs on 2026-12-03.
describe('classify, real-world pages', () => {
  it('treats the stock Apache 503 page as a server error, not maintenance', () => {
    const apache503 = `<html><head><title>503 Service Unavailable</title></head><body>
      <h1>Service Unavailable</h1>
      <p>The server is temporarily unable to service your request due to maintenance downtime or capacity problems. Please try again later.</p>
      </body></html>`;
    expect(classify(response(apache503, { httpStatus: 503 })).state).toBe(
      'degraded'
    );
    expect(classify(response(apache503, { httpStatus: 503 }), 1).state).toBe(
      'down'
    );
  });

  it('reports an Azure stopped-app page as a failure even with HTTP 403', () => {
    const azure =
      '<html><head><title>Web App - Unavailable</title></head><body><h1>Error 403 - This web app is stopped.</h1></body></html>';
    const result = classify(response(azure, { httpStatus: 403 }), 1);
    expect(result.state).toBe('down');
    expect(result.reason).toContain('app is stopped');
  });

  it('reports F5 and reCAPTCHA interstitials served with 200 as unsupported', () => {
    const f5 =
      '<title>Request Rejected</title><body>The requested URL was rejected. Please consult with your administrator.</body>';
    const recaptcha =
      '<title>Checking your browser - reCAPTCHA</title><body>Checking your browser before accessing www.pagibigfund.gov.ph ...</body>';
    for (const page of [f5, recaptcha]) {
      const result = classify(response(page));
      expect(result.state).toBe('unsupported');
      expect(result.reason).toContain('bot-protection page');
    }
  });

  // dbp.ph pages carry a ticker of past advisories, about 3,000 characters
  // of text in all; checked against a browser visit on 2026-12-05.
  const dbpTicker = (title: string) =>
    `<html><head><title>${title}</title></head><body>
    <h1>${title}</h1>
    <p>ADVISORIES 15 days ago — Client Advisory – System Maintenance (November 20, 2026). Read here.</p>
    <p>${'Loans and deposit products for development projects. '.repeat(55)}</p>
    </body></html>`;

  it('ignores an old maintenance advisory in a mid-length page’s ticker', () => {
    const result = classify(response(dbpTicker('DBP Digital Banking Portal')));
    expect(result.state).toBe('operational');
  });

  it('reports a 404 as a broken link even if its template mentions maintenance', () => {
    const result = classify(
      response(dbpTicker('Page not found'), { httpStatus: 404 }),
      1
    );
    expect(result.state).toBe('down');
    expect(result.reason).toContain('HTTP 404');
  });

  it('reads the eFOI 503 maintenance page by its heading', () => {
    const efoi =
      '<title>Maintenance · eFOI</title><body><h1>Temporary Maintenance</h1><p>The eFOI Portal is temporarily unavailable.</p></body>';
    const result = classify(response(efoi, { httpStatus: 503 }));
    expect(result.state).toBe('maintenance');
  });

  it('never marks a certificate problem as down', () => {
    expect(classify(networkError('tls'), 5).state).toBe('unsupported');
    expect(classify(response('', { httpStatus: 526 }), 5).state).toBe(
      'unsupported'
    );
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
      ).toBe('unsupported');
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
    expect(result.state).toBe('unsupported');
  });

  it('treats an empty 202 (AWS WAF challenge) as unsupported', () => {
    expect(classify(response('', { httpStatus: 202 })).state).toBe(
      'unsupported'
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
