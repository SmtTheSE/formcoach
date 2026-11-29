/**
 * Product identity in one place. Change the name, contact or company here.
 * Legal pages read `company` and `contactEmail`; fill them in before selling.
 */
export const BRAND = {
  name: 'SokKyaMal',
  tagline: 'Exercise library and workout planner',
  description:
    'SokKyaMal: an exercise library and rule-based workout planner with realistic demonstrations and the working muscles highlighted.',
  siteUrl: 'https://smtthese.github.io/formcoach/',
  /** Legal entity that operates the service, e.g. "SokKyaMal Co., Ltd.". */
  company: '',
  /** Support / legal contact, e.g. "support@sokkyamal.com". */
  contactEmail: '',
  /** Governing-law jurisdiction for the Terms, e.g. "Myanmar". */
  jurisdiction: '',
  /** Date the current legal pages took effect (YYYY-MM-DD). */
  legalUpdated: '2026-11-29',
} as const

/** Company name for legal text, falling back to the product name. */
export function operator(): string {
  return BRAND.company || `the operator of ${BRAND.name}`
}
