/**
 * The services whose live status BetterGov.ph tracks: the most-used online
 * government services, in the order the status page lists them. Each entry
 * is the slug of a published record in src/data/services/*.json; slugs are
 * stable where display names get edited.
 *
 * The list follows the home page's own picks (the "Most requested" cards and
 * the Hero quick links) plus eGovPH. Keep it short: every entry is checked
 * every 5 minutes, and every URL on it should be verified by hand.
 *
 * PhilSys registration is not tracked: as of 2026-12-05 PSA has disabled
 * online registration (walk-ins only), and its old address answers
 * automated checks with a gateway timeout, which would read as "down".
 *
 * Read by the status checker (functions/lib/service-status/targets.ts) and
 * the status page (src/pages/services/status.tsx).
 * functions/__tests__/service-status.test.ts fails if a slug stops matching
 * a published service.
 */
export const TRACKED_SERVICE_SLUGS: readonly string[] = [
  'schedule-passport-application-appointment',
  'apply-for-nbi-multipurpose-clearance',
  'request-a-birth-certificate-via-psa-serbilis',
  'register-or-update-bir-taxpayer-information-online-orus',
  'prepare-and-file-tax-returns-using-ebirforms',
  'get-a-drivers-license',
  'register-a-business-name',
  'pay-sss-contributions-online',
  'access-philhealth-member-records-and-self-service',
  'register-your-pag-ibig-members-information',
  'access-government-services-through-egovph',
];
