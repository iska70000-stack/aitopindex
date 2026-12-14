import { agencies, getAgencyCountryCode, type Agency, type Lang } from '../lib/data';
import { categories } from '../data/categories';
import { countryByCode } from '../data/countries';

export interface CountryMeta {
  code: string;
  slug: string;
  flag: string;
  name: Record<Lang, string>;
}

/** Extracts standardized country info from an agency's structured countryCode or HQ string */
export function extractCountry(agency: Agency): CountryMeta {
  const code = getAgencyCountryCode(agency);
  const cfg = code ? countryByCode(code) : undefined;
  if (cfg) {
    return {
      code: cfg.code,
      slug: cfg.slug,
      flag: cfg.flag,
      name: cfg.name,
    };
  }
  return {
    code: 'GLOBAL',
    slug: '',
    flag: '🌐',
    name: { en: 'International', ru: 'Международная' },
  };
}

export interface PlatformStats {
  companiesCount: number;
  verifiedCompaniesCount: number;
  integratorsCount: number;
  platformsCount: number;
  specialistsCount: number;
  reviewsCount: number;
  categoriesCount: number;
  countriesCount: number;
  countryBreakdown: Array<{
    code: string;
    slug: string;
    flag: string;
    name: Record<Lang, string>;
    count: number;
  }>;
  regionBreakdown: {
    'usa-eu': number;
    'cis-mena': number;
    global: number;
  };
}

let cachedStats: PlatformStats | null = null;

/** Single source of truth for real platform statistics computed directly from the database */
export function getPlatformStats(): PlatformStats {
  if (cachedStats) return cachedStats;

  const published = agencies.filter((a) => a.status === 'verified');
  const uniqueDomains = new Set<string>();
  const uniqueCompanies: Agency[] = [];

  for (const a of published) {
    const dom = (a.website || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    if (!uniqueDomains.has(dom)) {
      uniqueDomains.add(dom);
      uniqueCompanies.push(a);
    }
  }

  const countryMap = new Map<string, { code: string; slug: string; flag: string; name: Record<Lang, string>; count: number }>();

  let integratorsCount = 0;
  let platformsCount = 0;
  const regionBreakdown = { 'usa-eu': 0, 'cis-mena': 0, global: 0 };

  for (const a of uniqueCompanies) {
    if (a.entityType === 'platform') platformsCount++;
    else integratorsCount++;

    if (a.region === 'usa-eu') regionBreakdown['usa-eu']++;
    else if (a.region === 'cis-mena') regionBreakdown['cis-mena']++;
    else regionBreakdown.global++;

    const c = extractCountry(a);
    if (c.code !== 'GLOBAL') {
      const existing = countryMap.get(c.code);
      if (existing) {
        existing.count++;
      } else {
        countryMap.set(c.code, { ...c, count: 1 });
      }
    }
  }

  const countryBreakdown = Array.from(countryMap.values()).sort((a, b) => b.count - a.count);

  cachedStats = {
    companiesCount: uniqueCompanies.length,
    verifiedCompaniesCount: uniqueCompanies.length,
    integratorsCount,
    platformsCount,
    specialistsCount: 0, // Currently 0 verified individual specialist profiles in DB
    reviewsCount: 0, // Currently 0 published user reviews in DB
    categoriesCount: categories.length,
    countriesCount: countryBreakdown.length,
    countryBreakdown,
    regionBreakdown,
  };

  return cachedStats;
}
