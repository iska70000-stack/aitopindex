import type { Localized } from './categories';

/**
 * Minimum number of verified organizations required before a Country or
 * Skill × Country landing page is indexed (index, follow) and included in
 * sitemap.xml / navigation / llms.txt. Pages with an active paid sponsor
 * are also enabled. Adjust this single constant to tighten or loosen SEO gating.
 */
export const MIN_INDEX_COUNT = 3;

export interface CountryDef {
  code: string;
  slug: string;
  flag: string;
  name: Localized;
  /** Prepositional phrase for headings, e.g. "in the United States" / "в США" */
  inName: Localized;
  keywords: string[];
}

export type CountryConfig = CountryDef;

export const COUNTRIES: CountryDef[] = [
  {
    code: 'US',
    slug: 'united-states',
    flag: '🇺🇸',
    name: { en: 'United States', ru: 'США' },
    inName: { en: 'in the United States', ru: 'в США' },
    keywords: ['usa', 'united states', 'san francisco', 'new york', 'california', 'utah', 'lehi', 'iowa', 'des moines', 'los angeles', 'austin', 'boston', 'seattle', 'chicago', 'miami', 'raleigh', 'yuba city', 'texas'],
  },
  {
    code: 'UK',
    slug: 'united-kingdom',
    flag: '🇬🇧',
    name: { en: 'United Kingdom', ru: 'Великобритания' },
    inName: { en: 'in the United Kingdom', ru: 'в Великобритании' },
    keywords: ['uk', 'united kingdom', 'london', 'cambridge', 'chester', 'somerset', 'manchester', 'edinburgh', 'england'],
  },
  {
    code: 'RU',
    slug: 'russia',
    flag: '🇷🇺',
    name: { en: 'Russia', ru: 'Россия' },
    inName: { en: 'in Russia', ru: 'в России' },
    keywords: ['russia', 'россия', 'moscow', 'москва', 'petersburg', 'петербург', 'yekaterinburg', 'chelyabinsk', 'izhevsk', 'novosibirsk', 'kazan'],
  },
  {
    code: 'CA',
    slug: 'canada',
    flag: '🇨🇦',
    name: { en: 'Canada', ru: 'Канада' },
    inName: { en: 'in Canada', ru: 'в Канаде' },
    keywords: ['canada', 'toronto', 'vancouver', 'montreal', 'ottawa'],
  },
  {
    code: 'SE',
    slug: 'sweden',
    flag: '🇸🇪',
    name: { en: 'Sweden', ru: 'Швеция' },
    inName: { en: 'in Sweden', ru: 'в Швеции' },
    keywords: ['sweden', 'stockholm', 'karlskoga', 'gothenburg', 'malmo'],
  },
  {
    code: 'DE',
    slug: 'germany',
    flag: '🇩🇪',
    name: { en: 'Germany', ru: 'Германия' },
    inName: { en: 'in Germany', ru: 'в Германии' },
    keywords: ['germany', 'berlin', 'munich', 'hamburg', 'frankfurt'],
  },
  {
    code: 'AE',
    slug: 'uae',
    flag: '🇦🇪',
    name: { en: 'United Arab Emirates', ru: 'ОАЭ' },
    inName: { en: 'in the UAE', ru: 'в ОАЭ' },
    keywords: ['uae', 'united arab emirates', 'dubai', 'abu dhabi'],
  },
  {
    code: 'AU',
    slug: 'australia',
    flag: '🇦🇺',
    name: { en: 'Australia', ru: 'Австралия' },
    inName: { en: 'in Australia', ru: 'в Австралии' },
    keywords: ['australia', 'sydney', 'melbourne', 'brisbane'],
  },
  {
    code: 'IN',
    slug: 'india',
    flag: '🇮🇳',
    name: { en: 'India', ru: 'Индия' },
    inName: { en: 'in India', ru: 'в Индии' },
    keywords: ['india', 'bengaluru', 'bangalore', 'noida', 'mumbai', 'hyderabad', 'delhi', 'pune'],
  },
  {
    code: 'PL',
    slug: 'poland',
    flag: '🇵🇱',
    name: { en: 'Poland', ru: 'Польша' },
    inName: { en: 'in Poland', ru: 'в Польше' },
    keywords: ['poland', 'warsaw', 'krakow', 'wrocław', 'wroclaw'],
  },
  {
    code: 'IE',
    slug: 'ireland',
    flag: '🇮🇪',
    name: { en: 'Ireland', ru: 'Ирландия' },
    inName: { en: 'in Ireland', ru: 'в Ирландии' },
    keywords: ['ireland', 'dublin', 'cork'],
  },
  {
    code: 'AT',
    slug: 'austria',
    flag: '🇦🇹',
    name: { en: 'Austria', ru: 'Австрия' },
    inName: { en: 'in Austria', ru: 'в Австрии' },
    keywords: ['austria', 'vienna'],
  },
  {
    code: 'IL',
    slug: 'israel',
    flag: '🇮🇱',
    name: { en: 'Israel', ru: 'Израиль' },
    inName: { en: 'in Israel', ru: 'в Израиле' },
    keywords: ['israel', 'tel aviv', 'jerusalem'],
  },
  {
    code: 'CY',
    slug: 'cyprus',
    flag: '🇨🇾',
    name: { en: 'Cyprus', ru: 'Кипр' },
    inName: { en: 'in Cyprus', ru: 'на Кипре' },
    keywords: ['cyprus', 'nicosia', 'limassol'],
  },
  {
    code: 'AR',
    slug: 'argentina',
    flag: '🇦🇷',
    name: { en: 'Argentina', ru: 'Аргентина' },
    inName: { en: 'in Argentina', ru: 'в Аргентине' },
    keywords: ['argentina', 'mendoza', 'buenos aires'],
  },
  {
    code: 'BR',
    slug: 'brazil',
    flag: '🇧🇷',
    name: { en: 'Brazil', ru: 'Бразилия' },
    inName: { en: 'in Brazil', ru: 'в Бразилии' },
    keywords: ['brazil', 'brasil', 'sao paulo', 'são paulo'],
  },
  {
    code: 'FR',
    slug: 'france',
    flag: '🇫🇷',
    name: { en: 'France', ru: 'Франция' },
    inName: { en: 'in France', ru: 'во Франции' },
    keywords: ['france', 'paris'],
  },
  {
    code: 'NL',
    slug: 'netherlands',
    flag: '🇳🇱',
    name: { en: 'Netherlands', ru: 'Нидерланды' },
    inName: { en: 'in the Netherlands', ru: 'в Нидерландах' },
    keywords: ['netherlands', 'amsterdam'],
  },
  {
    code: 'ES',
    slug: 'spain',
    flag: '🇪🇸',
    name: { en: 'Spain', ru: 'Испания' },
    inName: { en: 'in Spain', ru: 'в Испании' },
    keywords: ['spain', 'madrid', 'barcelona'],
  },
  {
    code: 'SG',
    slug: 'singapore',
    flag: '🇸🇬',
    name: { en: 'Singapore', ru: 'Сингапур' },
    inName: { en: 'in Singapore', ru: 'в Сингапуре' },
    keywords: ['singapore'],
  },
];

export const countryByCode = (code?: string | null): CountryDef | undefined => {
  if (!code) return undefined;
  return COUNTRIES.find((c) => c.code === code.toUpperCase());
};

export const countryBySlug = (slug?: string | null): CountryDef | undefined => {
  if (!slug) return undefined;
  return COUNTRIES.find((c) => c.slug === slug.toLowerCase());
};

/**
 * Extracts ISO-2 country code from an existing HQ string without mutating empty HQ records.
 * Returns '' if HQ is empty or international/distributed.
 */
export function detectCountryCode(hqRaw?: string | null): string {
  const hq = String(hqRaw || '').trim().toLowerCase();
  if (!hq) return '';
  for (const c of COUNTRIES) {
    if (c.keywords.some((kw) => hq.includes(kw))) {
      return c.code;
    }
  }
  return '';
}
