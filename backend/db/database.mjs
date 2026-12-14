import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { normalizeDomain, hashPassword } from '../lib/security.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const DEFAULT_DB_PATH = process.env.AITOPINDEX_DB_PATH || path.join(__dirname, 'aitopindex.sqlite');

let dbInstance = null;

export function getDb(dbPath = DEFAULT_DB_PATH) {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schemaSql);

  const emailCols = db.prepare('PRAGMA table_info(email_queue)').all();
  if (!emailCols.some((c) => c.name === 'reply_to')) {
    db.exec("ALTER TABLE email_queue ADD COLUMN reply_to TEXT NOT NULL DEFAULT ''");
  }
  const submissionCols = db.prepare('PRAGMA table_info(submissions)').all();
  if (!submissionCols.some((c) => c.name === 'case_study_url')) {
    db.exec("ALTER TABLE submissions ADD COLUMN case_study_url TEXT NOT NULL DEFAULT ''");
  }
  const companyCols = db.prepare('PRAGMA table_info(companies)').all();
  if (!companyCols.some((c) => c.name === 'country_code')) {
    db.exec("ALTER TABLE companies ADD COLUMN country_code TEXT NOT NULL DEFAULT ''");
  }
  if (!companyCols.some((c) => c.name === 'custom_region_label')) {
    db.exec("ALTER TABLE companies ADD COLUMN custom_region_label TEXT NOT NULL DEFAULT ''");
  }

  dbInstance = db;
  seedInitialData(db);
  backfillCountryCodes(db);
  return db;
}

const COUNTRY_HQ_RULES = [
  ['US', /\b(usa|united states|u\.s\.a\.?|san francisco|new york|nyc|austin|boston|seattle|los angeles|chicago|miami|lehi|utah|california|texas|florida|delaware|silicon valley|atlanta|denver|dallas|brooklyn|mountain view|palo alto|santa monica)\b/i],
  ['UK', /\b(uk|united kingdom|england|britain|london|manchester|cambridge|oxford|edinburgh|bristol|leeds|birmingham)\b/i],
  ['RU', /\b(russia|moscow|st\.?\s*petersburg|saint petersburg|yekaterinburg|chelyabinsk|izhevsk|novosibirsk|kazan|samara|nizhny novgorod|innopolis|россия|москва|санкт-петербург)\b/i],
  ['CA', /\b(canada|toronto|vancouver|montreal|ottawa|calgary|waterloo)\b/i],
  ['SE', /\b(sweden|stockholm|gothenburg|malmö|malmo|karlskoga|uppsala)\b/i],
  ['DE', /\b(germany|berlin|munich|münchen|hamburg|frankfurt|cologne|stuttgart)\b/i],
  ['AE', /\b(uae|united arab emirates|dubai|abu dhabi|sharjah)\b/i],
  ['AU', /\b(australia|sydney|melbourne|brisbane|perth|adelaide)\b/i],
  ['IN', /\b(india|bengaluru|bangalore|mumbai|delhi|new delhi|hyderabad|pune|chennai|noida|gurgaon|gurugram)\b/i],
  ['PL', /\b(poland|warsaw|krakow|kraków|wrocław|wroclaw|gdansk|gdańsk|poznan|poznań)\b/i],
  ['IE', /\b(ireland|dublin|cork|galway)\b/i],
  ['AT', /\b(austria|vienna|wien|graz|salzburg)\b/i],
  ['IL', /\b(israel|tel aviv|jerusalem|haifa|herzliya)\b/i],
  ['CY', /\b(cyprus|nicosia|limassol|larnaca|paphos)\b/i],
  ['AR', /\b(argentina|buenos aires|cordoba|córdoba)\b/i],
  ['BR', /\b(brazil|brasil|são paulo|sao paulo|rio de janeiro|curitiba)\b/i],
  ['FR', /\b(france|paris|lyon|marseille|toulouse|nice)\b/i],
  ['NL', /\b(netherlands|amsterdam|rotterdam|utrecht|eindhoven|the hague)\b/i],
  ['ES', /\b(spain|madrid|barcelona|valencia|seville|malaga)\b/i],
  ['SG', /\b(singapore)\b/i],
];

export function detectCountryCodeFromHq(hq) {
  if (!hq || !String(hq).trim()) return '';
  for (const [code, regex] of COUNTRY_HQ_RULES) {
    if (regex.test(String(hq))) return code;
  }
  return '';
}

function backfillCountryCodes(db) {
  // IMPORTANT: Only backfill country_code for companies that ALREADY have a non-empty hq_en.
  // Never touch empty hq_en or default region labels on unmoderated profiles (preserves inbound lead funnel).
  const rows = db.prepare(`
    SELECT id, hq_en FROM companies
    WHERE (country_code IS NULL OR country_code = '') AND TRIM(hq_en) != ''
  `).all();
  if (rows.length > 0) {
    const upd = db.prepare('UPDATE companies SET country_code = ? WHERE id = ?');
    for (const r of rows) {
      const code = detectCountryCodeFromHq(r.hq_en);
      if (code) upd.run(code, r.id);
    }
  }
  // Ensure Eteya Consulting AB custom region label is persisted in DB
  db.prepare(`
    UPDATE companies
    SET custom_region_label = 'Small & Medium Businesses (Sweden)'
    WHERE id = 'eteya-consulting-ab' AND (custom_region_label IS NULL OR custom_region_label = '')
  `).run();
}

function seedInitialData(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM companies').get();
  if (countRow && countRow.cnt === 0) {
    const insertCompany = db.prepare(`
      INSERT OR IGNORE INTO companies (
        id, name, normalized_domain, website, entity_type, region,
        hq_en, hq_ru, categories_json, tech_stack_json,
        description_en, description_ru, min_budget_en, min_budget_ru,
        avg_roi_en, avg_roi_ru, deployed_agents_en_json, deployed_agents_ru_json,
        verification_status, publication_status, source, verified_date
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?
      )
    `);

    // 1. Seed 86 published companies from agencies.json
    const agenciesPath = path.join(PROJECT_ROOT, 'src/data/agencies.json');
    if (fs.existsSync(agenciesPath)) {
      const agencies = JSON.parse(fs.readFileSync(agenciesPath, 'utf8'));
      for (const a of agencies) {
        const domain = normalizeDomain(a.website) || `${a.id}.invalid`;
        insertCompany.run(
          a.id,
          a.name,
          domain,
          a.website,
          a.entityType || 'integrator',
          a.region || 'global',
          a.hq?.en || '',
          a.hq?.ru || '',
          JSON.stringify(a.categories || []),
          JSON.stringify(a.techStack || []),
          a.description?.en || '',
          a.description?.ru || '',
          a.minProjectBudget?.en || '',
          a.minProjectBudget?.ru || '',
          a.avgRoiTime?.en || '',
          a.avgRoiTime?.ru || '',
          JSON.stringify(a.deployedAgents?.en || []),
          JSON.stringify(a.deployedAgents?.ru || []),
          a.status === 'verified' ? 'verified' : 'listed',
          a.status === 'verified' ? 'published' : 'draft',
          'agencies.json',
          a.verifiedDate || null
        );
      }
    }

    // 2. Seed 58 candidate drafts from candidates_draft.json
    const candidatesPath = path.join(PROJECT_ROOT, 'src/data/candidates_draft.json');
    if (fs.existsSync(candidatesPath)) {
      const candidates = JSON.parse(fs.readFileSync(candidatesPath, 'utf8'));
      for (const c of candidates) {
        const domain = normalizeDomain(c.domain || c.website);
        if (!domain) continue;
        const id = domain.replace(/\./g, '-');
        insertCompany.run(
          id,
          c.name,
          domain,
          c.website || `https://${domain}`,
          'platform',
          'global',
          '',
          '',
          JSON.stringify([]),
          JSON.stringify([]),
          c.descriptionEn || '',
          '',
          '',
          '',
          '',
          '',
          '[]',
          '[]',
          'listed',
          'draft',
          'candidates_draft.json',
          null
        );
      }
    }
  }

  // Ensure initial admin user exists if ADMIN_INIT_PASSWORD is provided (or dev fallback only when NODE_ENV !== 'production')
  const adminCount = db.prepare('SELECT COUNT(*) AS cnt FROM admin_users').get();
  if (adminCount && adminCount.cnt === 0) {
    const adminUser = process.env.ADMIN_USERNAME || 'admin';
    const adminPass = process.env.ADMIN_INIT_PASSWORD || (process.env.NODE_ENV !== 'production' ? 'admin-dev-local-change-me' : '');
    if (adminPass) {
      db.prepare('INSERT INTO admin_users (username, password_hash, role) VALUES (?, ?, ?)').run(
        adminUser,
        hashPassword(adminPass),
        'superadmin'
      );
    }
  }
}

export function logAudit(db, { actor, action, entityType, entityId, details = {} }) {
  db.prepare(`
    INSERT INTO audit_logs (actor, action, entity_type, entity_id, details_json)
    VALUES (?, ?, ?, ?, ?)
  `).run(actor, action, entityType, String(entityId), JSON.stringify(details));
}

export function exportPublishedAgenciesJson(db) {
  const rows = db.prepare(`
    SELECT * FROM companies WHERE publication_status = 'published' ORDER BY name ASC
  `).all();

  const nowIso = new Date().toISOString();
  const activeSponsorships = db.prepare(`
    SELECT id, company_id, tier, scope_type, category_id, country_code, priority, starts_at, expires_at
    FROM sponsorships
    WHERE status = 'active' AND datetime(expires_at) > datetime(?)
    ORDER BY
      CASE tier WHEN 'spotlight' THEN 1 WHEN 'homepage' THEN 2 ELSE 3 END ASC,
      priority ASC,
      id ASC
  `).all(nowIso);

  const placementsByCompany = new Map();
  for (const sp of activeSponsorships) {
    const arr = placementsByCompany.get(sp.company_id) || [];
    arr.push({
      id: sp.id,
      tier: sp.tier,
      scopeType: sp.scope_type,
      categoryId: sp.category_id || undefined,
      countryCode: sp.country_code || undefined,
      priority: sp.priority,
      expiresAt: sp.expires_at,
    });
    placementsByCompany.set(sp.company_id, arr);
  }

  return rows.map((r) => {
    const countryCode = r.country_code || detectCountryCodeFromHq(r.hq_en) || '';
    const placements = placementsByCompany.get(r.id) || [];
    const obj = {
      id: r.id,
      name: r.name,
      website: r.website,
      type: r.entity_type === 'platform' ? 'platform' : 'agency',
      entityType: r.entity_type,
      region: r.region,
      categories: JSON.parse(r.categories_json || '[]'),
      markets: r.region === 'cis-mena' ? ['ru', 'en'] : ['global', 'en'],
      hq: { en: r.hq_en, ru: r.hq_ru || r.hq_en },
      minProjectBudget: { en: r.min_budget_en || 'Upon request', ru: r.min_budget_ru || 'По запросу' },
      avgRoiTime: { en: r.avg_roi_en || 'TBD', ru: r.avg_roi_ru || 'Уточняется' },
      deployedAgents: {
        en: JSON.parse(r.deployed_agents_en_json || '[]'),
        ru: JSON.parse(r.deployed_agents_ru_json || '[]'),
      },
      techStack: JSON.parse(r.tech_stack_json || '[]'),
      description: { en: r.description_en, ru: r.description_ru || r.description_en },
      score: 0,
      verifiedDate: r.verified_date || r.updated_at.slice(0, 10),
      status: 'verified',
    };
    if (countryCode) obj.countryCode = countryCode;
    if (r.custom_region_label) obj.customRegionLabel = r.custom_region_label;
    if (placements.length > 0) obj.placements = placements;
    return obj;
  });
}
