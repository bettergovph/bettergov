import type { Env } from '../types';
import {
  classify,
  type NetworkErrorKind,
  type Observation,
  type ServiceState,
} from '../lib/service-status/classify';
import { extractPageSignals } from '../lib/service-status/extract';
import { serviceStatusTargets } from '../lib/service-status/targets';

export const SNAPSHOT_KEY = 'service-status:v1';
/** URLs checked per cron run. Keeps each run under 50 subrequests with redirects. */
export const BATCH_SIZE = 25;
/** Workers allow 6 simultaneous open connections per invocation. */
const CONCURRENCY = 6;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 5;
const MAX_BODY_BYTES = 256 * 1024;
export const HISTORY_LENGTH = 24;
/** The cron in wrangler.jsonc that runs status checks. */
export const STATUS_CRON = '*/5 * * * *';

/** An honest identity: no browser spoofing, and a page that explains the bot. */
export const USER_AGENT =
  'BetterGovPH-StatusBot/1.0 (+https://bettergov.ph/services/status)';

export interface StoredResult {
  state: ServiceState;
  reason: string;
  httpStatus: number | null;
  responseMs: number;
  checkedAt: string;
  consecutiveFailures: number;
  /** Oldest first, at most HISTORY_LENGTH entries. */
  history: { t: string; s: ServiceState }[];
}

export interface StatusSnapshot {
  updatedAt: string | null;
  /** Index into the target list where the next run starts. */
  cursor: number;
  results: Record<string, StoredResult>;
}

const emptySnapshot = (): StatusSnapshot => ({
  updatedAt: null,
  cursor: 0,
  results: {},
});

function errorKindOf(error: unknown): NetworkErrorKind {
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : String(error);
  if (name === 'TimeoutError' || name === 'AbortError') return 'timeout';
  if (/dns|enotfound|getaddrinfo|name.*resolv/i.test(message)) return 'dns';
  if (/certificate|ssl|tls|handshake/i.test(message)) return 'tls';
  if (/econnrefused|econnreset|connection|socket|network/i.test(message)) {
    return 'connection';
  }
  return 'other';
}

const DOH_URL = 'https://cloudflare-dns.com/dns-query';

/**
 * Whether a hostname has an address, via DNS over HTTPS. Workers report a
 * DNS failure, an expired certificate and an incomplete certificate chain
 * with the same opaque "internal error", so this tells them apart.
 * Returns null when the lookup itself fails.
 */
export async function hostResolves(
  host: string,
  fetchImpl: typeof fetch = fetch
): Promise<boolean | null> {
  try {
    const response = await fetchImpl(
      `${DOH_URL}?name=${encodeURIComponent(host)}&type=A`,
      {
        headers: { Accept: 'application/dns-json' },
        signal: AbortSignal.timeout(5_000),
      }
    );
    if (!response.ok) return null;
    const body = (await response.json()) as {
      Status: number;
      Answer?: unknown[];
    };
    if (body.Status === 3) return false; // NXDOMAIN
    if (body.Status !== 0) return null;
    return (body.Answer?.length ?? 0) > 0;
  } catch {
    return null;
  }
}

/** Read at most maxBytes of a body, then stop downloading the rest. */
async function readHead(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number
): Promise<string> {
  if (!body) return '';
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let bytes = 0;
  let text = '';
  try {
    while (bytes < maxBytes) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      const room = maxBytes - bytes;
      const chunk = value.byteLength > room ? value.subarray(0, room) : value;
      bytes += chunk.byteLength;
      text += decoder.decode(chunk, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    void reader.cancel().catch(() => {});
  }
}

const isHtml = (contentType: string | null) =>
  !contentType || /html|xml|text\/plain/i.test(contentType);

/** One GET of a service URL, following up to MAX_REDIRECTS redirects itself. */
export async function checkUrl(
  url: string,
  fetchImpl: typeof fetch = fetch
): Promise<Observation> {
  const started = Date.now();
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const redirects: string[] = [];
  let current = url;
  try {
    for (let hop = 0; ; hop++) {
      const response = await fetchImpl(current, {
        redirect: 'manual',
        signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
      });
      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel();
        const next = new URL(location, current);
        if (!/^https?:$/.test(next.protocol)) break;
        if (hop >= MAX_REDIRECTS) {
          return {
            kind: 'error',
            errorKind: 'too_many_redirects',
            responseMs: Date.now() - started,
            finalUrl: current,
            redirects,
          };
        }
        current = next.toString();
        redirects.push(current);
        continue;
      }
      const html = isHtml(response.headers.get('content-type'))
        ? await readHead(response.body, MAX_BODY_BYTES)
        : (await response.body?.cancel(), '');
      return {
        kind: 'response',
        httpStatus: response.status,
        responseMs: Date.now() - started,
        finalUrl: current,
        redirects,
        retryAfter: response.headers.get('retry-after'),
        page: extractPageSignals(html),
      };
    }
    // A redirect to a non-web scheme: the site answered, nothing to read.
    return {
      kind: 'response',
      httpStatus: 200,
      responseMs: Date.now() - started,
      finalUrl: current,
      redirects,
      retryAfter: null,
      page: extractPageSignals(''),
    };
  } catch (error) {
    console.warn(
      `[service-status] ${url}: ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`
    );
    let errorKind = errorKindOf(error);
    if (errorKind === 'other') {
      const resolves = await hostResolves(new URL(current).hostname, fetchImpl);
      // The name resolves, so the connection itself failed: in practice a
      // certificate the Worker won't accept. Unresolvable means DNS.
      if (resolves === true) errorKind = 'tls';
      else if (resolves === false) errorKind = 'dns';
    }
    return {
      kind: 'error',
      errorKind,
      responseMs: Date.now() - started,
      finalUrl: current,
      redirects,
    };
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  work: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker)
  );
  return results;
}

/** Check the next batch of URLs and fold the results into the snapshot. */
export async function runStatusBatch(
  snapshot: StatusSnapshot,
  targets: string[],
  options: {
    batchSize?: number;
    fetchImpl?: typeof fetch;
    now?: () => Date;
  } = {}
): Promise<StatusSnapshot> {
  const batchSize = options.batchSize ?? BATCH_SIZE;
  const now = options.now ?? (() => new Date());
  if (targets.length === 0) return { ...snapshot, cursor: 0 };

  const start = snapshot.cursor % targets.length;
  const batch = Array.from(
    { length: Math.min(batchSize, targets.length) },
    (_, offset) => targets[(start + offset) % targets.length]
  );

  const observations = await mapWithConcurrency(batch, CONCURRENCY, url =>
    checkUrl(url, options.fetchImpl)
  );

  // Drop results for services that were removed from the data files.
  const known = new Set(targets);
  const results: Record<string, StoredResult> = Object.fromEntries(
    Object.entries(snapshot.results).filter(([url]) => known.has(url))
  );

  batch.forEach((url, index) => {
    const observation = observations[index];
    const previous = results[url];
    const { state, reason, consecutiveFailures } = classify(
      observation,
      previous?.consecutiveFailures ?? 0
    );
    const checkedAt = now().toISOString();
    results[url] = {
      state,
      reason,
      httpStatus:
        observation.kind === 'response' ? observation.httpStatus : null,
      responseMs: observation.responseMs,
      checkedAt,
      consecutiveFailures,
      history: [...(previous?.history ?? []), { t: checkedAt, s: state }].slice(
        -HISTORY_LENGTH
      ),
    };
  });

  return {
    updatedAt: now().toISOString(),
    cursor: (start + batch.length) % targets.length,
    results,
  };
}

export async function scheduled(
  _controller: ScheduledController,
  env: Env
): Promise<void> {
  try {
    const stored = await env.STATUS_KV.get<StatusSnapshot>(SNAPSHOT_KEY, {
      type: 'json',
    });
    const next = await runStatusBatch(
      stored ?? emptySnapshot(),
      serviceStatusTargets()
    );
    await env.STATUS_KV.put(SNAPSHOT_KEY, JSON.stringify(next));
  } catch (error) {
    console.error('[service-status] scheduled check failed:', error);
  }
}

/** GET /api/service-status: the latest result for every service URL. */
export async function onRequest(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;
  if (request.method !== 'GET') {
    return Response.json(
      { error: 'Method not allowed. Use GET.' },
      { status: 405, headers: { Allow: 'GET, OPTIONS' } }
    );
  }
  if (new URL(request.url).search) {
    return Response.json(
      { error: 'This endpoint takes no parameters' },
      { status: 400 }
    );
  }
  try {
    const snapshot =
      (await env.STATUS_KV.get<StatusSnapshot>(SNAPSHOT_KEY, {
        type: 'json',
      })) ?? emptySnapshot();
    return Response.json(
      {
        updatedAt: snapshot.updatedAt,
        // One batch per 5-minute cron run.
        checkEveryMinutes:
          Math.max(1, Math.ceil(serviceStatusTargets().length / BATCH_SIZE)) *
          5,
        results: snapshot.results,
      },
      { headers: { 'Cache-Control': 'public, max-age=120' } }
    );
  } catch {
    console.error('[service-status] Unable to read status snapshot');
    return Response.json(
      { error: 'Service status temporarily unavailable' },
      { status: 502 }
    );
  }
}
