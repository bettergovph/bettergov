// @vitest-environment node
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../index';
import type { Env } from '../types';
import {
  checkUrl,
  HISTORY_LENGTH,
  runStatusBatch,
  SNAPSHOT_KEY,
  STATUS_CRON,
  USER_AGENT,
  type StatusSnapshot,
} from '../api/service-status';
import {
  SERVICE_FILES,
  serviceStatusTargets,
} from '../lib/service-status/targets';
import { TRACKED_SERVICE_SLUGS } from '../../src/data/trackedServices';

const html = (title: string) =>
  new Response(
    `<html><head><title>${title}</title></head><body></body></html>`,
    {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }
  );

const redirect = (location: string) =>
  new Response(null, { status: 302, headers: { Location: location } });

const empty = (): StatusSnapshot => ({
  updatedAt: null,
  cursor: 0,
  results: {},
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('service status targets', () => {
  it('imports every category file in src/data/services', () => {
    const dir = join(__dirname, '../../src/data/services');
    const files = readdirSync(dir)
      .filter(name => name.endsWith('.json'))
      .map(name => name.replace(/\.json$/, ''))
      .sort();
    expect(Object.keys(SERVICE_FILES).sort()).toEqual(files);
  });

  it('lists the tracked services’ URLs once each, in list order', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(
      serviceStatusTargets(
        {
          a: [
            { slug: 'orus', url: 'https://orus.bir.gov.ph/' },
            { slug: 'orus-update', url: 'https://orus.bir.gov.ph/' },
            { slug: 'hidden', url: 'https://hidden.gov.ph/', published: false },
            { slug: 'email', url: 'mailto:help@gov.ph' },
            { slug: 'untracked', url: 'https://other.gov.ph/' },
          ],
          b: [{ slug: 'egov', url: 'https://e.gov.ph/' }],
        },
        ['egov', 'orus', 'orus-update', 'hidden', 'email', 'missing']
      )
    ).toEqual(['https://e.gov.ph/', 'https://orus.bir.gov.ph/']);
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it('finds a published service with a web address for every tracked slug', () => {
    const published = new Map(
      Object.values(SERVICE_FILES)
        .flat()
        .filter(record => record.published !== false)
        .map(record => [record.slug, record.url])
    );
    expect(new Set(TRACKED_SERVICE_SLUGS).size).toBe(
      TRACKED_SERVICE_SLUGS.length
    );
    for (const slug of TRACKED_SERVICE_SLUGS) {
      expect(published.get(slug), slug).toMatch(/^https?:\/\//);
    }
    expect(serviceStatusTargets()).toHaveLength(TRACKED_SERVICE_SLUGS.length);
  });
});

describe('checkUrl', () => {
  it('identifies itself honestly and follows redirects itself', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(redirect('/home'))
      .mockResolvedValueOnce(html('eGov PH'));

    const observation = await checkUrl('https://egov.gov.ph/', fetchImpl);

    expect(observation).toMatchObject({
      kind: 'response',
      httpStatus: 200,
      finalUrl: 'https://egov.gov.ph/home',
      redirects: ['https://egov.gov.ph/home'],
    });
    const init = fetchImpl.mock.calls[0][1]!;
    expect(init.redirect).toBe('manual');
    expect((init.headers as Record<string, string>)['User-Agent']).toBe(
      USER_AGENT
    );
  });

  it('stops after five redirects', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => redirect('https://loop.gov.ph/again'));
    const observation = await checkUrl('https://loop.gov.ph/', fetchImpl);
    expect(observation).toMatchObject({
      kind: 'error',
      errorKind: 'too_many_redirects',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(6);
  });

  it('reports network failures by kind', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError('getaddrinfo ENOTFOUND nowhere.gov.ph'));
    await expect(
      checkUrl('https://nowhere.gov.ph/', fetchImpl)
    ).resolves.toMatchObject({ kind: 'error', errorKind: 'dns' });
  });

  it('tells a dead hostname from a certificate problem with a DNS lookup', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const opaque = new Error('internal error; reference = abc123');
    const doh = (body: object) =>
      new Response(JSON.stringify(body), {
        headers: { 'Content-Type': 'application/dns-json' },
      });

    const certIssue = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(opaque)
      .mockResolvedValueOnce(
        doh({ Status: 0, Answer: [{ type: 1, data: '203.0.113.5' }] })
      );
    await expect(
      checkUrl('https://efps.bir.gov.ph/', certIssue)
    ).resolves.toMatchObject({ kind: 'error', errorKind: 'tls' });
    expect(String(certIssue.mock.calls[1][0])).toBe(
      'https://cloudflare-dns.com/dns-query?name=efps.bir.gov.ph&type=A'
    );

    const deadHost = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(opaque)
      .mockResolvedValueOnce(doh({ Status: 3 }));
    await expect(
      checkUrl('https://gone.gov.ph/', deadHost)
    ).resolves.toMatchObject({ kind: 'error', errorKind: 'dns' });

    const lookupFails = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(opaque)
      .mockRejectedValueOnce(new Error('offline'));
    await expect(
      checkUrl('https://unknown.gov.ph/', lookupFails)
    ).resolves.toMatchObject({ kind: 'error', errorKind: 'other' });
  });

  it('does not read the body of a non-HTML answer', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('%PDF-1.7 under maintenance', {
        headers: { 'Content-Type': 'application/pdf' },
      })
    );
    const observation = await checkUrl('https://forms.gov.ph/a.pdf', fetchImpl);
    expect(observation.kind === 'response' && observation.page.text).toBe('');
  });
});

describe('runStatusBatch', () => {
  const targets = [
    'https://a.gov.ph/',
    'https://b.gov.ph/',
    'https://c.gov.ph/',
  ];
  const now = () => new Date('2026-12-03T08:00:00Z');

  it('checks one batch, records results and advances the cursor', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementation(async input =>
        String(input).startsWith('https://b.')
          ? html('Bureau - Under Maintenance')
          : html('Portal')
      );

    const next = await runStatusBatch(empty(), targets, {
      batchSize: 2,
      fetchImpl,
      now,
    });

    expect(next.cursor).toBe(2);
    expect(next.updatedAt).toBe('2026-12-03T08:00:00.000Z');
    expect(next.results['https://a.gov.ph/'].state).toBe('operational');
    expect(next.results['https://b.gov.ph/']).toMatchObject({
      state: 'maintenance',
      httpStatus: 200,
      history: [{ t: '2026-12-03T08:00:00.000Z', s: 'maintenance' }],
    });
    expect(next.results['https://c.gov.ph/']).toBeUndefined();
  });

  it('wraps around the list', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => html('Portal'));
    const next = await runStatusBatch({ ...empty(), cursor: 2 }, targets, {
      batchSize: 2,
      fetchImpl,
      now,
    });
    expect(Object.keys(next.results).sort()).toEqual([
      'https://a.gov.ph/',
      'https://c.gov.ph/',
    ]);
    expect(next.cursor).toBe(1);
  });

  it('carries the failure count so a second failure reads as down', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError('ECONNREFUSED'));
    const first = await runStatusBatch(empty(), ['https://a.gov.ph/'], {
      fetchImpl,
      now,
    });
    const second = await runStatusBatch(first, ['https://a.gov.ph/'], {
      fetchImpl,
      now,
    });
    expect(first.results['https://a.gov.ph/'].state).toBe('degraded');
    expect(second.results['https://a.gov.ph/'].state).toBe('down');
  });

  it('caps history and drops services that were removed', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => html('Portal'));
    const history = Array.from({ length: HISTORY_LENGTH }, (_, i) => ({
      t: `2026-12-02T${String(i).padStart(2, '0')}:00:00.000Z`,
      s: 'operational' as const,
    }));
    const previous: StatusSnapshot = {
      updatedAt: null,
      cursor: 0,
      results: {
        'https://a.gov.ph/': {
          state: 'operational',
          reason: '',
          httpStatus: 200,
          responseMs: 100,
          checkedAt: history.at(-1)!.t,
          consecutiveFailures: 0,
          history,
        },
        'https://removed.gov.ph/': {
          ...{ state: 'down', reason: '', httpStatus: null, responseMs: 0 },
          checkedAt: '',
          consecutiveFailures: 2,
          history: [],
        },
      },
    };

    const next = await runStatusBatch(previous, ['https://a.gov.ph/'], {
      fetchImpl,
      now,
    });

    expect(next.results['https://a.gov.ph/'].history).toHaveLength(
      HISTORY_LENGTH
    );
    expect(next.results['https://a.gov.ph/'].history.at(-1)!.t).toBe(
      '2026-12-03T08:00:00.000Z'
    );
    expect(next.results['https://removed.gov.ph/']).toBeUndefined();
  });
});

describe('/api/service-status and the status cron', () => {
  const statusKV = { get: vi.fn(), put: vi.fn() };
  const limiter = { limit: async () => ({ success: true }) };
  const env = {
    API_RATE_LIMITER: limiter,
    STATUS_KV: statusKV,
  } as unknown as Env;
  const call = (path: string, method = 'GET', withEnv: Env = env) =>
    worker.fetch(
      new Request(`https://www.gov.ph${path}`, {
        method,
        headers: {
          Origin: 'https://www.gov.ph',
          'CF-Connecting-IP': '192.0.2.1',
        },
      }),
      withEnv,
      {} as ExecutionContext
    );

  beforeEach(() => {
    statusKV.get.mockReset();
    statusKV.put.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('serves the stored snapshot without the cursor', async () => {
    statusKV.get.mockResolvedValue({
      updatedAt: '2026-12-03T08:00:00.000Z',
      cursor: 7,
      results: { 'https://orus.bir.gov.ph/': { state: 'maintenance' } },
    });
    const response = await call('/api/service-status');
    expect(response.status).toBe(200);
    expect(statusKV.get).toHaveBeenCalledWith(SNAPSHOT_KEY, { type: 'json' });
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toMatchObject({
      updatedAt: '2026-12-03T08:00:00.000Z',
      results: { 'https://orus.bir.gov.ph/': { state: 'maintenance' } },
    });
    expect(body).not.toHaveProperty('cursor');
    expect(body.checkEveryMinutes).toBe(5);
  });

  it('answers before the first check has run', async () => {
    statusKV.get.mockResolvedValue(null);
    const body = await (await call('/api/service-status')).json();
    expect(body).toMatchObject({ updatedAt: null, results: {} });
  });

  it('rejects writes and parameters', async () => {
    expect((await call('/api/service-status', 'POST')).status).toBe(405);
    expect((await call('/api/service-status?url=x')).status).toBe(400);
  });

  it('answers 503 when STATUS_KV is not declared', async () => {
    const bare = { API_RATE_LIMITER: limiter } as unknown as Env;
    const response = await call('/api/service-status', 'GET', bare);
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      missingBindings: ['STATUS_KV'],
    });
  });

  it('runs only the status check on the status cron', async () => {
    statusKV.get.mockResolvedValue(null);
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockImplementation(async () => html('Portal'))
    );
    const weatherKV = { get: vi.fn(), put: vi.fn() };
    await worker.scheduled(
      { cron: STATUS_CRON } as ScheduledController,
      {
        ...env,
        WEATHER_KV: weatherKV,
      } as unknown as Env
    );

    expect(statusKV.put).toHaveBeenCalledTimes(1);
    const [key, value] = statusKV.put.mock.calls[0];
    expect(key).toBe(SNAPSHOT_KEY);
    expect(Object.keys(JSON.parse(value).results).length).toBeGreaterThan(0);
    expect(weatherKV.put).not.toHaveBeenCalled();
  });
});
