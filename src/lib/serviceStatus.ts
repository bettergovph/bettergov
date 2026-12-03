/**
 * Live status of the online government services, as checked by the Worker
 * cron in functions/api/service-status.ts. Kept in sync with
 * functions/lib/service-status/classify.ts by hand: the frontend and the
 * Worker are built separately.
 */

export type ServiceState =
  | 'operational'
  | 'maintenance'
  | 'degraded'
  | 'down'
  | 'unverified';

/** Shown in place of a state before a service's first check. */
export type DisplayState = ServiceState | 'pending';

export const SERVICE_STATES: ServiceState[] = [
  'operational',
  'maintenance',
  'degraded',
  'down',
  'unverified',
];

/** Short labels for a flag. Text is always shown: colour is never the only cue. */
export const STATE_LABELS: Record<DisplayState, string> = {
  operational: 'Live',
  maintenance: 'Maintenance',
  degraded: 'Having issues',
  down: 'Down',
  unverified: 'Can’t check',
  pending: 'Not checked yet',
};

/** One-line meanings for legends and filters. */
export const STATE_DESCRIPTIONS: Record<DisplayState, string> = {
  operational: 'The site answered normally.',
  maintenance:
    'The site says it is under maintenance or temporarily unavailable.',
  degraded: 'The site was slow or failed once; we are checking it again.',
  down: 'The site failed two checks in a row.',
  unverified:
    'The site blocks automated checks, so we can’t tell from here. It may still work in your browser.',
  pending: 'This service has not been checked yet.',
};
