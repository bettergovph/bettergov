/**
 * Live status of the online government services, as checked by the Worker
 * cron in functions/api/service-status.ts. Kept in sync with
 * functions/lib/service-status/classify.ts by hand: the frontend and the
 * Worker are built separately.
 */

import { useEffect, useState } from 'react';
import { fetchWithCache } from './api';

export type ServiceState =
  | 'operational'
  | 'maintenance'
  | 'degraded'
  | 'down'
  | 'unsupported';

/** Shown in place of a state before a service's first check. */
export type DisplayState = ServiceState | 'pending';

export const SERVICE_STATES: ServiceState[] = [
  'operational',
  'maintenance',
  'degraded',
  'down',
  'unsupported',
];

/** Short labels for a flag. Text is always shown: colour is never the only cue. */
export const STATE_LABELS: Record<DisplayState, string> = {
  operational: 'Live',
  maintenance: 'Maintenance',
  degraded: 'Having issues',
  down: 'Down',
  unsupported: 'Unsupported',
  pending: 'Not checked yet',
};

/** One-line meanings for legends and filters. */
export const STATE_DESCRIPTIONS: Record<DisplayState, string> = {
  operational: 'The site answered normally.',
  maintenance:
    'The site says it is under maintenance or temporarily unavailable.',
  degraded: 'The site was slow or failed once; we are checking it again.',
  down: 'The site failed two checks in a row.',
  unsupported:
    'Automatic status checks aren’t supported for this site: it blocks automated visitors, or our checker can’t verify its security certificate. It may still work in your browser.',
  pending: 'This service has not been checked yet.',
};

export interface ServiceStatusResult {
  state: ServiceState;
  reason: string;
  httpStatus: number | null;
  responseMs: number;
  checkedAt: string;
  consecutiveFailures: number;
  /** Oldest first, at most 24 checks. */
  history: { t: string; s: ServiceState }[];
}

export interface ServiceStatusResponse {
  /** When the last batch of checks ran; null before the first one. */
  updatedAt: string | null;
  /** About how often each service is checked. */
  checkEveryMinutes: number;
  /** Keyed by the service's `url`, exactly as in src/data/services. */
  results: Record<string, ServiceStatusResult>;
}

/** Results change every few minutes, so keep them briefly. */
const STATUS_CACHE_MS = 2 * 60 * 1000;

export const fetchServiceStatus = (): Promise<ServiceStatusResponse> =>
  fetchWithCache('/api/service-status', STATUS_CACHE_MS);

export function useServiceStatus(): {
  status: ServiceStatusResponse | null;
  error: boolean;
  loading: boolean;
} {
  const [status, setStatus] = useState<ServiceStatusResponse | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchServiceStatus()
      .then(data => {
        if (active) setStatus(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { status, error, loading };
}

/** The state to show for a service URL, or 'pending' before its first check. */
export const displayStateFor = (
  status: ServiceStatusResponse | null,
  url: string
): DisplayState => status?.results[url]?.state ?? 'pending';
