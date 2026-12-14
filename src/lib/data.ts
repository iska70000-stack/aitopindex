import agenciesJson from '../data/agencies.json';
import {
  categories,
  categoryById,
  categoryBySlug,
  type Category,
  type CategoryId,
  type FaqItem,
  type Lang,
  type Localized,
} from '../data/categories';

import {
  COUNTRIES as countries,
  countryByCode,
  countryBySlug,
  detectCountryCode,
  MIN_INDEX_COUNT,
  type CountryConfig,
} from '../data/countries';

export const SITE = 'https://www.aitopindex.com';
export const BRAND = 'AITopIndex';
export const LANGS: Lang[] = ['en', 'ru'];

export type EntityType = 'integrator' | 'platform';
export type Region = 'usa-eu' | 'cis-mena' | 'global';
export type SponsorshipTier = 'spotlight' | 'top3' | 'homepage';
export type SponsorshipScope = 'homepage' | 'global' | 'category' | 'country' | 'category_country';

export interface SponsorshipPlacement {
  id: number;
  tier: SponsorshipTier;
  scopeType: SponsorshipScope;
  categoryId?: string;
  countryCode?: string;
  priority: number;
  expiresAt: string;
}

export interface Agency {
  id: string;
  name: string;
  website: string;
  type: 'agency' | 'platform' | 'studio' | 'lab';
  entityType: EntityType;
  region: Region;
  countryCode?: string;
  customRegionLabel?: string;
  placements?: SponsorshipPlacement[];
  categories: CategoryId[];
  markets: string[];
  hq: Localized;
  minProjectBudget: Localized;
  avgRoiTime: Localized;
  deployedAgents: Localized<string[]>;
  techStack: string[];
  description: Localized;
  score: number;
  verifiedDate: string;
  status: string;
}

export const agencies: Agency[] = (agenciesJson as Agency[])
  .filter((a) => a.status === 'verified')
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));

/** Returns top 2 flagship agencies per category for the homepage preview (18 total). */
export const featuredAgencies = (lang: Lang): Agency[] => {
  const seen = new Set<string>();
  const list: Agency[] = [];
  for (const cat of categories) {
    const topForCat = agenciesFor(cat.id, lang).slice(0, 2);
    for (const a of topForCat) {
      if (!seen.has(a.id)) {
        seen.add(a.id);
        list.push(a);
      }
    }
  }
  if (list.length < 18) {
    const pool = agenciesByLang(lang);
    for (const a of pool) {
      if (!seen.has(a.id)) {
        seen.add(a.id);
        list.push(a);
        if (list.length >= 18) break;
      }
    }
  }
  return list.slice(0, 18);
};

/** Sort agencies prioritizing regional relevance: RU/CIS/UAE on /ru/, Global/US/EU on /en/ */
export const agenciesByLang = (lang: Lang): Agency[] => {
  return [...agencies].sort((a, b) => {
    if (lang === 'ru') {
      const aRu = a.markets.includes('ru-cis') || a.markets.includes('uae');
      const bRu = b.markets.includes('ru-cis') || b.markets.includes('uae');
      if (aRu && !bRu) return -1;
      if (!aRu && bRu) return 1;
    } else {
      const aGlobal =
        a.markets.includes('global') ||
        a.markets.includes('us') ||
        a.markets.includes('eu') ||
        a.markets.includes('uk');
      const bGlobal =
        b.markets.includes('global') ||
        b.markets.includes('us') ||
        b.markets.includes('eu') ||
        b.markets.includes('uk');
      if (aGlobal && !bGlobal) return -1;
      if (!aGlobal && bGlobal) return 1;
    }
    return a.name.localeCompare(b.name, lang);
  });
};

export const agencyById = (id: string) => agencies.find((a) => a.id === id);

export const agenciesFor = (cat: CategoryId, lang?: Lang) => {
  return agencies.filter((a) => a.categories.includes(cat))
    .sort((a, b) => a.name.localeCompare(b.name, lang ?? 'en'));
};

/* ------------------------------------------------------------------ */
/* Matrix (Skill × Country) & Sponsorship Slot Helpers                 */
/* ------------------------------------------------------------------ */
export function getAgencyCountryCode(a: Agency): string | null {
  if (a.countryCode && countryByCode(a.countryCode)) return a.countryCode.toUpperCase();
  return detectCountryCode(a.hq?.en || '');
}

export function agenciesForCountry(countryCode: string, lang?: Lang): Agency[] {
  const code = countryCode.toUpperCase();
  return agencies
    .filter((a) => getAgencyCountryCode(a) === code)
    .sort((a, b) => a.name.localeCompare(b.name, lang ?? 'en'));
}

export function agenciesForMatrix(cat: CategoryId, countryCode: string, lang?: Lang): Agency[] {
  const code = countryCode.toUpperCase();
  return agencies
    .filter((a) => a.categories.includes(cat) && getAgencyCountryCode(a) === code)
    .sort((a, b) => a.name.localeCompare(b.name, lang ?? 'en'));
}

export function getActivePlacements(a: Agency): SponsorshipPlacement[] {
  if (!a.placements || a.placements.length === 0) return [];
  const now = Date.now();
  return a.placements.filter((p) => !p.expiresAt || Date.parse(p.expiresAt) > now);
}

export function hasAnyActiveSponsorship(a: Agency): SponsorshipPlacement | null {
  const active = getActivePlacements(a);
  if (active.length === 0) return null;
  const order: Record<SponsorshipTier, number> = { spotlight: 1, homepage: 2, top3: 3 };
  return [...active].sort((x, y) => order[x.tier] - order[y.tier])[0];
}

export interface ScopedPlacements {
  spotlight: Agency | null;
  top3: Agency[];
  regular: Agency[];
}

/**
 * Splits a list of agencies into #1 Spotlight, Featured Top 3, and alphabetical organic entries
 * for a specific page scope (category, country, or category_country).
 */
export function getScopedPlacements(
  pool: Agency[],
  scope: { scopeType: 'category' | 'country' | 'category_country'; categoryId?: CategoryId; countryCode?: string }
): ScopedPlacements {
  const matches = (p: SponsorshipPlacement) => {
    if (p.scopeType === 'global') return true;
    if (p.scopeType !== scope.scopeType) return false;
    if (scope.scopeType === 'category') return p.categoryId === scope.categoryId;
    if (scope.scopeType === 'country') return (p.countryCode || '').toUpperCase() === (scope.countryCode || '').toUpperCase();
    if (scope.scopeType === 'category_country') {
      return p.categoryId === scope.categoryId && (p.countryCode || '').toUpperCase() === (scope.countryCode || '').toUpperCase();
    }
    return false;
  };

  let spotlight: { agency: Agency; priority: number } | null = null;
  const top3Candidates: { agency: Agency; priority: number }[] = [];

  for (const agency of pool) {
    const active = getActivePlacements(agency).filter(matches);
    if (active.length === 0) continue;
    const spot = active.find((p) => p.tier === 'spotlight');
    if (spot) {
      if (!spotlight || spot.priority < spotlight.priority) {
        spotlight = { agency, priority: spot.priority };
      }
      continue;
    }
    const t3 = active.find((p) => p.tier === 'top3');
    if (t3) {
      top3Candidates.push({ agency, priority: t3.priority });
    }
  }

  const spotlightAgency = spotlight ? spotlight.agency : null;
  const top3 = top3Candidates
    .filter((c) => c.agency.id !== spotlightAgency?.id)
    .sort((a, b) => a.priority - b.priority || a.agency.name.localeCompare(b.agency.name, 'en'))
    .slice(0, 3)
    .map((c) => c.agency);

  const promotedIds = new Set<string>([
    ...(spotlightAgency ? [spotlightAgency.id] : []),
    ...top3.map((a) => a.id),
  ]);

  const regular = pool.filter((a) => !promotedIds.has(a.id));
  return { spotlight: spotlightAgency, top3, regular };
}

/** Returns up to 6 active homepage / global sponsored agencies for the homepage showcase. */
export function getHomepageSpotlights(): Array<{ agency: Agency; placement: SponsorshipPlacement }> {
  const list: Array<{ agency: Agency; placement: SponsorshipPlacement }> = [];
  for (const agency of agencies) {
    const active = getActivePlacements(agency).filter(
      (p) => p.scopeType === 'homepage' || p.scopeType === 'global' || p.tier === 'homepage'
    );
    if (active.length === 0) continue;
    active.sort((a, b) => a.priority - b.priority);
    list.push({ agency, placement: active[0] });
  }
  return list
    .sort((a, b) => a.placement.priority - b.placement.priority || a.agency.name.localeCompare(b.agency.name, 'en'))
    .slice(0, 6);
}

export interface CountryPageInfo {
  country: CountryConfig;
  count: number;
  hasSponsor: boolean;
  indexable: boolean;
}

export function getCountryPages(): CountryPageInfo[] {
  const result: CountryPageInfo[] = [];
  for (const country of countries) {
    const list = agenciesForCountry(country.code);
    const scoped = getScopedPlacements(list, { scopeType: 'country', countryCode: country.code });
    const hasSponsor = Boolean(scoped.spotlight || scoped.top3.length > 0);
    if (list.length > 0 || hasSponsor) {
      result.push({
        country,
        count: list.length,
        hasSponsor,
        indexable: list.length >= MIN_INDEX_COUNT || hasSponsor,
      });
    }
  }
  return result.sort((a, b) => b.count - a.count || a.country.name.en.localeCompare(b.country.name.en));
}

export interface MatrixPageInfo {
  category: Category;
  country: CountryConfig;
  count: number;
  hasSponsor: boolean;
  indexable: boolean;
}

export function getMatrixPages(): MatrixPageInfo[] {
  const result: MatrixPageInfo[] = [];
  for (const category of categories) {
    for (const country of countries) {
      const list = agenciesForMatrix(category.id, country.code);
      const scoped = getScopedPlacements(list, {
        scopeType: 'category_country',
        categoryId: category.id,
        countryCode: country.code,
      });
      const hasSponsor = Boolean(scoped.spotlight || scoped.top3.length > 0);
      if (list.length > 0 || hasSponsor) {
        result.push({
          category,
          country,
          count: list.length,
          hasSponsor,
          indexable: list.length >= MIN_INDEX_COUNT || hasSponsor,
        });
      }
    }
  }
  return result.sort((a, b) => b.count - a.count);
}

/* ------------------------------------------------------------------ */
/* Stack filter pills                                                  */
/* ------------------------------------------------------------------ */
export const FILTERS: { key: string; label: string; match: RegExp }[] = [
  { key: 'n8n', label: 'n8n', match: /\bn8n\b/i },
  { key: 'make', label: 'Make', match: /^make$/i },
  { key: 'amocrm', label: 'AmoCRM', match: /amocrm/i },
  { key: 'bitrix24', label: 'Bitrix24', match: /bitrix/i },
  { key: 'hubspot', label: 'HubSpot', match: /hubspot/i },
  { key: 'vapi', label: 'Vapi Voice', match: /vapi|retell|bland|twilio|telephony|voice ai|elevenlabs/i },
  { key: 'runway', label: 'Runway / Sora', match: /runway|sora|kling|generative video/i },
  { key: 'rag', label: 'RAG / LangChain', match: /\brag\b|langchain|langgraph|llamaindex/i },
];

export const filterKeysFor = (a: Agency): string[] =>
  FILTERS.filter((f) => a.techStack.some((t) => f.match.test(t))).map((f) => f.key);

/* ------------------------------------------------------------------ */
/* Dates, plurals, helpers                                             */
/* ------------------------------------------------------------------ */
export const BUILD_DATE = new Date();
export const YEAR = BUILD_DATE.getFullYear();

export const latestVerified = (): string =>
  agencies.reduce((max, a) => (a.verifiedDate > max ? a.verifiedDate : max), '1970-01-01');

export const formatMonthYear = (iso: string, lang: Lang) => {
  const d = new Date(iso + 'T12:00:00Z');
  const s = d.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  // ru-RU yields "ноябрь 2026 г." → "Ноябрь 2026"
  return (s.charAt(0).toUpperCase() + s.slice(1)).replace(/\s?г\.$/, '');
};

export const formatDate = (iso: string, lang: Lang) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });

/** Russian plural: pluralRu(72, ['компания','компании','компаний']) → 'компании' */
export function pluralRu(n: number, forms: [string, string, string]): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return forms[0];
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
  return forms[2];
}

export const plural = (lang: Lang, n: number, en: [string, string], ru: [string, string, string]) =>
  lang === 'ru' ? pluralRu(n, ru) : n === 1 ? en[0] : en[1];

/** Round down to the nearest 5 for “72+” style counters. */
export const roundedCount = (n: number) => (n >= 10 ? Math.floor(n / 5) * 5 : n);

export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

export const url = (p: string) => `${SITE}${p.startsWith('/') ? p : '/' + p}`;

/** Prefix for localized routes: '' for default EN (root), '/ru' for Russian */
export const langPrefix = (lang: Lang): string => (lang === 'ru' ? '/ru' : '');

/** Build a localized route path (EN at root '/', RU under '/ru/') */
export const langPath = (lang: Lang, subPath = '/'): string => {
  const clean = subPath.startsWith('/') ? subPath : '/' + subPath;
  return lang === 'ru' ? `/ru${clean}` : clean;
};

export const categoryPath = (lang: Lang, id: CategoryId) => langPath(lang, `/${categoryById(id).slug[lang]}/`);
export const countryPath = (lang: Lang, countrySlug: string) => langPath(lang, `/country/${countrySlug}/`);
export const matrixPath = (lang: Lang, id: CategoryId, countrySlug: string) =>
  langPath(lang, `/${categoryById(id).slug[lang]}/${countrySlug}/`);
export const agencyPath = (lang: Lang, id: string) => langPath(lang, `/agency/${id}/`);

export const otherLang = (lang: Lang): Lang => (lang === 'en' ? 'ru' : 'en');

export { categories, categoryById, categoryBySlug, countries, countryByCode, countryBySlug, MIN_INDEX_COUNT };
export type { Category, CategoryId, CountryConfig, FaqItem, Lang, Localized };
