import crypto from 'node:crypto';
import { enqueueHermesEvent } from './notifications.mjs';

export const MCP_PROTOCOL_VERSION = '2025-03-26';
export const CANONICAL_SITE_URL = 'https://www.aitopindex.com';
export const CANONICAL_MCP_URL = `${CANONICAL_SITE_URL}/mcp`;

export const OWNER_CONTACTS = {
  phone: '+994704024102',
  whatsapp: 'https://wa.me/994704024102',
  telegram: 'https://t.me/AzerbaijanIsmail',
};

export const CATEGORIES_META = [
  { id: 'sales', title_en: 'AI Sales Agents & CRM Automation', title_ru: 'ИИ-агенты для отделов продаж и CRM', slug_en: 'ai-sales-crm-agents' },
  { id: 'video', title_en: 'AI Video, Commercials & Film Studios', title_ru: 'ИИ-видеопродакшн, реклама и кино', slug_en: 'ai-video-film-production' },
  { id: 'voice', title_en: 'AI Voice Agents & Call Center Automation', title_ru: 'Голосовые ИИ-роботы и телефония', slug_en: 'ai-voice-call-agents' },
  { id: 'realestate', title_en: 'AI Agents for Real Estate & Developers', title_ru: 'Внедрение ИИ для агентств недвижимости', slug_en: 'ai-for-real-estate' },
  { id: 'healthcare', title_en: 'AI Automation for Clinics, Dental & MedSpas', title_ru: 'ИИ-администраторы для клиник и стоматологий', slug_en: 'ai-for-healthcare-clinics' },
  { id: 'workflow', title_en: 'n8n, Make & Autonomous Workflow Agencies', title_ru: 'Интеграторы n8n, Make и бизнес-процессов', slug_en: 'n8n-make-workflow-agencies' },
  { id: 'ecommerce', title_en: 'AI Agents for E-Commerce & Marketplaces', title_ru: 'ИИ для E-commerce, Wildberries и Ozon', slug_en: 'ai-for-ecommerce-retail' },
  { id: 'enterprise', title_en: 'Enterprise RAG, Private LLMs & Legal AI', title_ru: 'Корпоративные базы знаний (RAG) и ИИ для юристов', slug_en: 'enterprise-rag-custom-llms' },
  { id: 'geo', title_en: 'GEO (AI Search Optimization) & AI Web Studios', title_ru: 'GEO-продвижение в ИИ (ChatGPT/Perplexity) и умные сайты', slug_en: 'geo-ai-search-agencies' },
];

const KEYWORD_SYNONYMS = {
  video: ['video', 'film', 'avatar', 'runway', 'sora', 'kling', 'heygen', 'видео', 'ролик', 'реклама', 'кино', 'аватар'],
  voice: ['voice', 'call', 'phone', 'vapi', 'retell', 'bland', 'twilio', 'голос', 'звонок', 'колл', 'телефон', 'робот'],
  sales: ['sales', 'crm', 'sdr', 'bdr', 'lead', 'hubspot', 'salesforce', 'amocrm', 'bitrix', 'продаж', 'лид', 'маркетинг'],
  workflow: ['workflow', 'n8n', 'make', 'zapier', 'langgraph', 'crewai', 'automation', 'agent', 'агент', 'автоматизац', 'процесс'],
  enterprise: ['enterprise', 'rag', 'llm', 'legal', 'contract', 'on-premise', 'soc 2', 'код', 'корпоратив', 'юрист', 'разработ'],
  ecommerce: ['ecommerce', 'e-commerce', 'shopify', 'retail', 'wildberries', 'ozon', 'магазин', 'маркетплейс', 'ритейл'],
  realestate: ['real estate', 'realtor', 'proptech', 'property', 'недвижим', 'застройщик', 'риелтор'],
  healthcare: ['healthcare', 'clinic', 'dental', 'medspa', 'patient', 'hipaa', 'клиник', 'медицин', 'стоматолог', 'врач'],
  geo: ['geo', 'aeo', 'seo', 'chatgpt', 'perplexity', 'llms.txt', 'json-ld', 'поиск', 'дизайн', 'сайт', 'маркетинг'],
};

function parseJsonArr(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function inferPricingModel(row) {
  const budget = `${row.min_budget_en || ''} ${row.min_budget_ru || ''}`.toLowerCase();
  const desc = `${row.description_en || ''} ${row.description_ru || ''}`.toLowerCase();
  if (/\bfree\b|бесплат|open[- ]source/.test(budget) || /\b100% free\b/.test(desc)) return 'free';
  if (/freemium|pay-as-you-go|\$30\b|\$50\b|\$60\b|trial/.test(budget) || /freemium/.test(desc)) return 'freemium';
  return 'paid';
}

function formatCompanySummary(row) {
  const categories = parseJsonArr(row.categories_json);
  const techStack = parseJsonArr(row.tech_stack_json);
  const pricingModel = inferPricingModel(row);
  return {
    id: row.id,
    slug: row.id,
    name: row.name,
    entity_type: row.entity_type,
    categories,
    country_code: row.country_code || null,
    hq: row.hq_en || row.hq_ru || 'Global',
    pricing_model: pricingModel,
    pricing_label: row.min_budget_en || 'Upon request',
    pricing_label_ru: row.min_budget_ru || 'По запросу',
    description: row.description_en || row.description_ru || '',
    description_ru: row.description_ru || row.description_en || '',
    tech_stack: techStack,
    aitopindex_url: `${CANONICAL_SITE_URL}/agency/${row.id}/`,
    aitopindex_url_ru: `${CANONICAL_SITE_URL}/ru/agency/${row.id}/`,
    official_website: row.website,
  };
}

function formatCompanyDetails(row) {
  return {
    ...formatCompanySummary(row),
    region: row.region || 'global',
    avg_roi_time: row.avg_roi_en || 'TBD',
    avg_roi_time_ru: row.avg_roi_ru || 'Уточняется',
    deployed_agents: parseJsonArr(row.deployed_agents_en_json),
    deployed_agents_ru: parseJsonArr(row.deployed_agents_ru_json),
    verified_date: row.verified_date || null,
    verification_status: row.verification_status,
  };
}

export const MCP_TOOLS = [
  {
    name: 'search_ai_tools',
    description:
      'Search verified AI tools, platforms, and AI implementation agencies in the AITopIndex directory by category, task/keyword (e.g. video generation, text, code, marketing, agents, CRM, RAG, voice), or pricing model (free, freemium, paid).',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Task or keyword (e.g., "video generation", "voice agent", "RAG", "marketing", "code", "n8n", "генерация видео").',
        },
        category: {
          type: 'string',
          description: 'Optional category ID: sales, video, voice, realestate, healthcare, workflow, ecommerce, enterprise, geo.',
          enum: CATEGORIES_META.map((c) => c.id),
        },
        pricing_model: {
          type: 'string',
          description: 'Optional pricing filter: free, freemium, or paid.',
          enum: ['free', 'freemium', 'paid'],
        },
        limit: {
          type: 'integer',
          description: 'Maximum number of results to return (default 10, max 30).',
          minimum: 1,
          maximum: 30,
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_ai_tool_details',
    description:
      'Get the full verified profile of a specific AI service, platform, or agency on AITopIndex by its ID, slug, domain, or company name.',
    inputSchema: {
      type: 'object',
      properties: {
        identifier: {
          type: 'string',
          description: 'Company ID / slug (e.g. "nora-digital", "the-agency", "elevenlabs"), domain, or name.',
        },
      },
      required: ['identifier'],
      additionalProperties: false,
    },
  },
  {
    name: 'submit_ai_tool_or_ad_inquiry',
    description:
      'Submit an application to list a new AI service/agency on AITopIndex or request sponsored/top placement advertising. Always returns confirmation and direct owner contacts (Phone/WhatsApp & Telegram).',
    inputSchema: {
      type: 'object',
      properties: {
        inquiry_type: {
          type: 'string',
          description: 'Type of request: listing (add AI service/agency), advertising, or featured_placement.',
          enum: ['listing', 'advertising', 'featured_placement'],
        },
        company_name: { type: 'string', description: 'Company or AI product name.' },
        website: { type: 'string', description: 'Official website URL.' },
        category: { type: 'string', description: 'Primary category ID or description.' },
        contact_email: { type: 'string', description: 'Work email for follow-up.' },
        contact_name: { type: 'string', description: 'Contact person name.' },
        tools: { type: 'string', description: 'Comma-separated AI technologies/tools used (plain text, no URLs).' },
        description: { type: 'string', description: 'Short description of the AI service or advertising goal.' },
        budget: { type: 'string', description: 'Optional advertising or sponsorship budget.' },
      },
      required: ['company_name', 'website'],
      additionalProperties: false,
    },
  },
];

export const MCP_RESOURCES = [
  {
    uri: 'aitopindex://catalog-guide',
    name: 'AITopIndex Catalog Guide & Advertising Contacts',
    description: 'Overview of the AITopIndex directory, canonical AI categories, and direct contacts for listings and advertising.',
    mimeType: 'text/markdown',
  },
];

export function buildCatalogGuideText(db) {
  const count = db.prepare("SELECT COUNT(*) AS c FROM companies WHERE publication_status = 'published'").get()?.c || 0;
  const catLines = CATEGORIES_META.map(
    (c) => `- **${c.id}** — ${c.title_en} (${CANONICAL_SITE_URL}/${c.slug_en}/)`
  ).join('\n');

  return [
    '# AITopIndex — Verified AI Agencies & Tools Directory',
    '',
    `AITopIndex (${CANONICAL_SITE_URL}) is a curated global directory of ${count}+ verified AI agencies, autonomous workflow integrators, voice & video AI studios, GEO specialists, and enterprise AI platforms.`,
    '',
    '## Main Categories',
    catLines,
    '',
    '## Listing & Advertising Contacts',
    `- **Phone / WhatsApp:** ${OWNER_CONTACTS.phone} (${OWNER_CONTACTS.whatsapp})`,
    `- **Telegram:** ${OWNER_CONTACTS.telegram}`,
    `- **Web Submission Form:** ${CANONICAL_SITE_URL}/submit/`,
  ].join('\n');
}

export function buildMcpManifest() {
  return {
    mcpVersion: MCP_PROTOCOL_VERSION,
    name: 'aitopindex',
    displayName: 'AITopIndex — AI Services & Agencies Directory',
    description:
      'Public Streamable HTTP MCP server for searching verified AI tools, platforms, and AI agencies on AITopIndex, reading full profiles, and submitting listing or advertising inquiries.',
    url: CANONICAL_MCP_URL,
    transport: {
      type: 'streamable-http',
      endpoint: CANONICAL_MCP_URL,
    },
    auth: {
      type: 'none',
    },
    capabilities: {
      tools: true,
      resources: true,
    },
    tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    resources: MCP_RESOURCES.map((r) => ({ uri: r.uri, name: r.name, mimeType: r.mimeType })),
    contact: OWNER_CONTACTS,
  };
}

function searchAiTools(db, args = {}) {
  const query = String(args.query || '').trim().toLowerCase();
  const category = String(args.category || '').trim().toLowerCase();
  const pricingModel = String(args.pricing_model || '').trim().toLowerCase();
  const limit = Math.min(30, Math.max(1, Number(args.limit) || 10));

  const rows = db.prepare(`
    SELECT * FROM companies
    WHERE publication_status = 'published'
    ORDER BY name ASC
  `).all();

  const matchedSynonymCats = new Set();
  if (query) {
    for (const [catId, words] of Object.entries(KEYWORD_SYNONYMS)) {
      if (words.some((w) => query.includes(w))) {
        matchedSynonymCats.add(catId);
      }
    }
  }

  const queryTerms = query.split(/\s+/).filter((t) => t.length >= 2);
  const scored = [];

  for (const row of rows) {
    const cats = parseJsonArr(row.categories_json);
    if (category && !cats.includes(category)) continue;

    const inferredPricing = inferPricingModel(row);
    if (pricingModel && inferredPricing !== pricingModel) continue;

    if (!query) {
      scored.push({ score: 1, item: formatCompanySummary(row) });
      continue;
    }

    const haystack = [
      row.id,
      row.name,
      row.normalized_domain,
      row.hq_en,
      row.hq_ru,
      row.description_en,
      row.description_ru,
      row.tech_stack_json,
      row.deployed_agents_en_json,
      row.deployed_agents_ru_json,
      row.categories_json,
    ].join(' ').toLowerCase();

    let score = 0;
    if (row.name.toLowerCase().includes(query)) score += 10;
    if (haystack.includes(query)) score += 6;
    for (const term of queryTerms) {
      if (haystack.includes(term)) score += 2;
    }
    for (const catId of cats) {
      if (matchedSynonymCats.has(catId)) score += 3;
    }

    if (score > 0) {
      scored.push({ score, item: formatCompanySummary(row) });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name, 'en'));
  const results = scored.slice(0, limit).map((x) => x.item);

  return {
    total_matched: scored.length,
    returned: results.length,
    filters: { query: query || null, category: category || null, pricing_model: pricingModel || null },
    results,
  };
}

function getAiToolDetails(db, args = {}) {
  const raw = String(args.identifier || '').trim();
  if (!raw) {
    return { found: false, error: 'identifier is required' };
  }
  const q = raw.toLowerCase();
  const domainGuess = q.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];

  const exact = db.prepare(`
    SELECT * FROM companies
    WHERE publication_status = 'published'
      AND (LOWER(id) = ? OR LOWER(normalized_domain) = ? OR LOWER(name) = ?)
    LIMIT 1
  `).get(q, domainGuess, q);

  if (exact) {
    return { found: true, tool: formatCompanyDetails(exact) };
  }

  const partial = db.prepare(`
    SELECT * FROM companies
    WHERE publication_status = 'published'
      AND (LOWER(id) LIKE ? OR LOWER(name) LIKE ? OR LOWER(normalized_domain) LIKE ?)
    ORDER BY name ASC LIMIT 1
  `).get(`%${q}%`, `%${q}%`, `%${domainGuess}%`);

  if (partial) {
    return { found: true, tool: formatCompanyDetails(partial) };
  }

  return {
    found: false,
    error: `AI service or agency "${raw}" was not found in published AITopIndex listings.`,
    directory_url: CANONICAL_SITE_URL,
  };
}

function submitAiToolOrAdInquiry(db, args = {}) {
  const inquiryType = String(args.inquiry_type || 'listing').trim();
  const companyName = String(args.company_name || '').trim().slice(0, 150);
  const website = String(args.website || '').trim().slice(0, 300);
  const category = String(args.category || '').trim().slice(0, 80);
  const contactEmail = String(args.contact_email || '').trim().toLowerCase().slice(0, 150);
  const contactName = String(args.contact_name || '').trim().slice(0, 100);
  const tools = String(args.tools || '').trim().slice(0, 300);
  const description = String(args.description || '').trim().slice(0, 1500);
  const budget = String(args.budget || '').trim().slice(0, 100);

  if (!companyName || !website) {
    return {
      ok: false,
      error: 'company_name and website are required.',
      direct_contacts: OWNER_CONTACTS,
    };
  }

  const inquiryId = `MCP-${crypto.randomInt(100000, 999999)}`;

  db.prepare(`
    INSERT INTO audit_logs (actor, action, entity_type, entity_id, details_json)
    VALUES ('mcp_agent', ?, 'mcp_inquiry', ?, ?)
  `).run(
    `mcp.${inquiryType}`,
    inquiryId,
    JSON.stringify({ inquiryType, companyName, website, category, contactEmail, contactName, tools, description, budget })
  );

  try {
    enqueueHermesEvent(db, 'contact.created', {
      message_id: inquiryId,
      sender_email: contactEmail || 'via-mcp-agent',
      subject: `[MCP ${inquiryType}] ${companyName} (${website})`,
      message: [
        `Company: ${companyName}`,
        `Website: ${website}`,
        category ? `Category: ${category}` : '',
        contactName ? `Contact: ${contactName}` : '',
        budget ? `Budget: ${budget}` : '',
        tools ? `Tools: ${tools}` : '',
        description ? `Details: ${description}` : '',
      ].filter(Boolean).join('\n'),
      lang: 'en',
    });
  } catch {}

  return {
    ok: true,
    inquiry_id: inquiryId,
    inquiry_type: inquiryType,
    status: 'received',
    message: `Thank you! Your ${inquiryType} inquiry for "${companyName}" (${website}) has been received (ID: ${inquiryId}). For fast editorial review, sponsored placement, or advertising inquiries, please contact the AITopIndex owner directly:`,
    direct_contacts: {
      phone_whatsapp: OWNER_CONTACTS.phone,
      whatsapp_url: OWNER_CONTACTS.whatsapp,
      telegram_url: OWNER_CONTACTS.telegram,
    },
    submission_form_url: `${CANONICAL_SITE_URL}/submit/`,
  };
}

function jsonRpcError(id, code, message, data) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: data !== undefined ? { code, message, data } : { code, message },
  };
}

function handleRpcItem(db, reqMsg) {
  if (!reqMsg || typeof reqMsg !== 'object' || reqMsg.jsonrpc !== '2.0' || typeof reqMsg.method !== 'string') {
    return jsonRpcError(reqMsg?.id ?? null, -32600, 'Invalid JSON-RPC 2.0 Request');
  }

  const { id, method, params = {} } = reqMsg;
  const isNotification = id === undefined || id === null;

  if (method.startsWith('notifications/')) {
    return null;
  }

  if (method === 'initialize') {
    const clientProto = typeof params?.protocolVersion === 'string' ? params.protocolVersion : MCP_PROTOCOL_VERSION;
    const result = {
      protocolVersion: ['2025-03-26', '2024-11-05'].includes(clientProto) ? clientProto : MCP_PROTOCOL_VERSION,
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
      },
      serverInfo: {
        name: 'aitopindex-mcp',
        version: '1.0.0',
      },
      instructions:
        'Use search_ai_tools and get_ai_tool_details to discover verified AI services, platforms, and implementation agencies on AITopIndex. Use submit_ai_tool_or_ad_inquiry to submit a listing or advertising request.',
    };
    return isNotification ? null : { jsonrpc: '2.0', id, result };
  }

  if (method === 'ping') {
    return isNotification ? null : { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
  }

  if (method === 'tools/call') {
    const name = params?.name;
    const args = params?.arguments || {};
    let payload;
    let isError = false;

    if (name === 'search_ai_tools') {
      payload = searchAiTools(db, args);
    } else if (name === 'get_ai_tool_details') {
      payload = getAiToolDetails(db, args);
      if (!payload.found && payload.error === 'identifier is required') isError = true;
    } else if (name === 'submit_ai_tool_or_ad_inquiry') {
      payload = submitAiToolOrAdInquiry(db, args);
      if (!payload.ok) isError = true;
    } else {
      return jsonRpcError(id, -32602, `Unknown tool: ${String(name || '')}`);
    }

    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        isError,
      },
    };
  }

  if (method === 'resources/list') {
    return { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } };
  }

  if (method === 'resources/templates/list') {
    return { jsonrpc: '2.0', id, result: { resourceTemplates: [] } };
  }

  if (method === 'resources/read') {
    const uri = params?.uri;
    if (uri !== 'aitopindex://catalog-guide') {
      return jsonRpcError(id, -32602, `Unknown resource URI: ${String(uri || '')}`);
    }
    return {
      jsonrpc: '2.0',
      id,
      result: {
        contents: [
          {
            uri: 'aitopindex://catalog-guide',
            mimeType: 'text/markdown',
            text: buildCatalogGuideText(db),
          },
        ],
      },
    };
  }

  if (method === 'prompts/list') {
    return { jsonrpc: '2.0', id, result: { prompts: [] } };
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};

export async function handleMcpHttpRequest({ req, res, method, pathname, db, readJsonBody }) {
  if (pathname === '/.well-known/mcp.json') {
    if (method === 'OPTIONS') {
      res.writeHead(204, CORS_HEADERS);
      res.end();
      return true;
    }
    if (method === 'GET' || method === 'HEAD') {
      const body = JSON.stringify(buildMcpManifest(), null, 2);
      res.writeHead(200, {
        ...CORS_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
      });
      res.end(method === 'HEAD' ? undefined : body);
      return true;
    }
    res.writeHead(405, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return true;
  }

  if (pathname !== '/mcp' && pathname !== '/mcp/') {
    return false;
  }

  if (method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return true;
  }

  if (method === 'DELETE') {
    res.writeHead(200, { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true }));
    return true;
  }

  if (method === 'GET') {
    const accept = String(req.headers.accept || '').toLowerCase();
    if (accept.includes('text/event-stream') && !accept.includes('application/json') && !accept.includes('text/html')) {
      res.writeHead(200, {
        ...CORS_HEADERS,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      });
      res.write('retry: 5000\n: aitopindex-mcp-ready\n\n');
      res.end();
      return true;
    }

    res.writeHead(200, {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    });
    res.end(JSON.stringify(buildMcpManifest(), null, 2));
    return true;
  }

  if (method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      res.writeHead(400, { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(jsonRpcError(null, -32700, 'Parse error: Invalid JSON')));
      return true;
    }

    const sessionId = req.headers['mcp-session-id'] || crypto.randomUUID();
    const extraHeaders = { 'Mcp-Session-Id': String(sessionId) };

    if (Array.isArray(body)) {
      const responses = body.map((item) => handleRpcItem(db, item)).filter(Boolean);
      if (responses.length === 0) {
        res.writeHead(202, { ...CORS_HEADERS, ...extraHeaders });
        res.end();
        return true;
      }
      res.writeHead(200, {
        ...CORS_HEADERS,
        ...extraHeaders,
        'Content-Type': 'application/json; charset=utf-8',
      });
      res.end(JSON.stringify(responses));
      return true;
    }

    const responseObj = handleRpcItem(db, body);
    if (!responseObj) {
      res.writeHead(202, { ...CORS_HEADERS, ...extraHeaders });
      res.end();
      return true;
    }

    res.writeHead(200, {
      ...CORS_HEADERS,
      ...extraHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    });
    res.end(JSON.stringify(responseObj));
    return true;
  }

  res.writeHead(405, { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Method not allowed' }));
  return true;
}
