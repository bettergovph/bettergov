/**
 * The service URLs the status checker visits: the URLs of the most-used
 * services listed in src/data/trackedServices.ts, looked up by slug in
 * src/data/services/*.json. The Worker can't glob files at runtime, so each
 * category file is imported by name; functions/__tests__/service-status.test.ts
 * fails if one is missing here.
 */
import { TRACKED_SERVICE_SLUGS } from '../../../src/data/trackedServices';
import businessTrade from '../../../src/data/services/business-trade.json';
import certificatesIds from '../../../src/data/services/certificates-ids.json';
import contributions from '../../../src/data/services/contributions.json';
import disasterWeather from '../../../src/data/services/disaster-weather.json';
import education from '../../../src/data/services/education.json';
import employment from '../../../src/data/services/employment.json';
import health from '../../../src/data/services/health.json';
import housing from '../../../src/data/services/housing.json';
import passportTravel from '../../../src/data/services/passport-travel.json';
import socialServices from '../../../src/data/services/social-services.json';
import tax from '../../../src/data/services/tax.json';
import transportDriving from '../../../src/data/services/transport-driving.json';
import uncategorized from '../../../src/data/services/uncategorized.json';

interface ServiceRecord {
  slug: string;
  url: string;
  published?: boolean;
}

/** Category slug → that category's service file. */
export const SERVICE_FILES: Record<string, ServiceRecord[]> = {
  'business-trade': businessTrade,
  'certificates-ids': certificatesIds,
  contributions,
  'disaster-weather': disasterWeather,
  education,
  employment,
  health,
  housing,
  'passport-travel': passportTravel,
  'social-services': socialServices,
  tax,
  'transport-driving': transportDriving,
  uncategorized,
};

/**
 * Distinct http(s) URLs of the tracked services, in the tracked list's
 * order. A slug with no published record is skipped with a warning.
 */
export function serviceStatusTargets(
  files: Record<string, ServiceRecord[]> = SERVICE_FILES,
  slugs: readonly string[] = TRACKED_SERVICE_SLUGS
): string[] {
  const bySlug = new Map<string, ServiceRecord>();
  for (const records of Object.values(files)) {
    for (const record of records) {
      if (record.published !== false) bySlug.set(record.slug, record);
    }
  }
  const urls = new Set<string>();
  for (const slug of slugs) {
    const record = bySlug.get(slug);
    if (record && /^https?:\/\//i.test(record.url)) {
      urls.add(record.url);
    } else {
      console.warn(`[service-status] No published service for "${slug}"`);
    }
  }
  return [...urls];
}
