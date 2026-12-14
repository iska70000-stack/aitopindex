import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_DB = path.join(__dirname, 'db/test_run.sqlite');
const TEST_BACKUP_DIR = path.join(__dirname, 'db/test_backups');
for (const ext of ['', '-shm', '-wal']) {
  if (fs.existsSync(TEST_DB + ext)) fs.unlinkSync(TEST_DB + ext);
}

process.env.AITOPINDEX_DB_PATH = TEST_DB;
process.env.AITOPINDEX_BACKUP_DIR = TEST_BACKUP_DIR;
process.env.NODE_ENV = 'development';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_INIT_PASSWORD = 'test-secure-password-123';
process.env.SESSION_SECRET = 'test-session-secret-123';
// Simulate unreachable Email & Hermes endpoints to test resilience
delete process.env.RESEND_API_KEY;
delete process.env.AITOPINDEX_TELEGRAM_BOT_TOKEN;
process.env.ADMIN_ALERT_EMAIL = 'admin@example.com';
process.env.HERMES_WEBHOOK_URL = 'http://127.0.0.1:59999/unreachable';
process.env.HERMES_WEBHOOK_SECRET = 'hermes-test-secret';

const { server } = await import('./server.mjs');
const { getDb } = await import('./db/database.mjs');
const { runBackupAndVerify } = await import('./scripts/backup.mjs');

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

try {
  // 1. Stats check
  const statsRes = await fetch(`${baseUrl}/api/stats`);
  assert.equal(statsRes.status, 200);
  const stats = await statsRes.json();
  const catalog = JSON.parse(fs.readFileSync(new URL('../src/data/agencies.json', import.meta.url), 'utf8'));
  assert.equal(stats.companiesCount, catalog.filter((a) => a.status === 'verified').length);
  assert.equal(stats.draftsCount, 58);
  console.log('[PASS] 1. DB Seed & /api/stats');

  // 2. Invalid submission rejected
  const badSub = await fetch(`${baseUrl}/api/submissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ organization_name: 'A', website_url: 'not-a-domain', work_email: 'bad' }),
  });
  assert.equal(badSub.status, 400);
  console.log('[PASS] 2. Invalid submission rejected (400)');

  const application = {
    organization_name: 'Test Neural Systems',
    website_url: 'https://www.testneuralsystems.io/about',
    category_id: 'enterprise',
    description: 'Внедрение корпоративных RAG-систем и ИИ-агентов.',
    tech_stack: 'Python, LangChain',
    case_study_url: 'https://testneuralsystems.io/cases/rag',
    work_email: 'founders@testneuralsystems.io',
    lang: 'ru',
    source: 'web_listing_form',
  };
  const invalidCase = await fetch(`${baseUrl}/api/submissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...application, case_study_url: 'not a link' }),
  });
  assert.equal(invalidCase.status, 400);

  const urlInTools = await fetch(`${baseUrl}/api/submissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...application, tech_stack: 'https://testneuralsystems.io/' }),
  });
  assert.equal(urlInTools.status, 400);

  const homepageDupCase = await fetch(`${baseUrl}/api/submissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...application, case_study_url: 'https://testneuralsystems.io/' }),
  });
  assert.equal(homepageDupCase.status, 400);

  const { formatHermesMessage } = await import('./lib/notifications.mjs');
  const previewMsg = formatHermesMessage('listing.submitted', { data: { organization_name: 'Test' } });
  assert.ok(previewMsg.startsWith('🟣 [AITopIndex]\n'));
  console.log('[PASS] 2b. Tools URL check, homepage case check & 🟣 [AITopIndex] tag');

  // 3. Valid Get Listed submission (RU) even when Hermes/Email unreachable
  const validSub = await fetch(`${baseUrl}/api/submissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(application),
  });
  assert.equal(validSub.status, 201);
  const subData = await validSub.json();
  assert.equal(subData.status, 'pending');
  assert.equal(subData.message, 'Заявка получена. Наша редакция рассмотрит её.');
  const storedCase = getDb().prepare('SELECT case_study_url, tech_stack FROM submissions WHERE submission_uid = ?').get(subData.submission_id);
  assert.equal(storedCase.case_study_url, application.case_study_url);
  assert.equal(storedCase.tech_stack, application.tech_stack);
  console.log('[PASS] 3. Valid Get Listed saved despite unreachable Email/Hermes:', subData.submission_id);

  // 4. Duplicate submission check
  const dupSub = await fetch(`${baseUrl}/api/submissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      organization_name: 'Test Neural Systems Copy',
      website_url: 'testneuralsystems.io',
      category_id: 'enterprise',
      description: 'Duplicate domain submission test.',
      work_email: 'hi@testneuralsystems.io',
      lang: 'en',
    }),
  });
  assert.equal(dupSub.status, 409);
  console.log('[PASS] 4. Duplicate domain blocked (409)');

  // 5. Find an AI Partner Lead
  const leadRes = await fetch(`${baseUrl}/api/leads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      company_name: 'Acme Logistics',
      contact_name: 'Jane Doe',
      work_email: 'jane@acmelogistics.com',
      country: 'United States',
      industry: 'Logistics',
      required_solution: 'Voice AI & Call Center',
      project_description: 'Need automated voice dispatch for 500 daily carrier calls.',
      estimated_budget: '$15,000 - $30,000',
      consent_gdpr: true,
      lang: 'en',
    }),
  });
  assert.equal(leadRes.status, 201);
  console.log('[PASS] 5. Client Lead saved in separate leads table');

  // 6. Unauthorized & CSRF checks
  const unauthRes = await fetch(`${baseUrl}/api/admin/dashboard`);
  assert.equal(unauthRes.status, 401);

  const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'test-secure-password-123' }),
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();
  const cookie = loginRes.headers.get('set-cookie').split(';')[0];
  assert.ok(loginBody.csrfToken, 'Login must issue CSRF token');

  const listSubs = await fetch(`${baseUrl}/api/admin/submissions`, { headers: { Cookie: cookie } });
  const subsList = await listSubs.json();
  const subRowId = subsList.submissions[0].id;

  // Attempt mutation WITHOUT CSRF token -> must return 403
  const noCsrfRes = await fetch(`${baseUrl}/api/admin/submissions/${subRowId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(noCsrfRes.status, 403);
  console.log('[PASS] 6. Auth (401) & CSRF protection (403) verified');

  // Mutation WITH valid CSRF token -> 200
  const approveRes = await fetch(`${baseUrl}/api/admin/submissions/${subRowId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': loginBody.csrfToken },
    body: JSON.stringify({ status: 'approved', moderator_notes: 'Domain verified' }),
  });
  assert.equal(approveRes.status, 200);

  const statsAfter = await (await fetch(`${baseUrl}/api/stats`)).json();
  assert.equal(statsAfter.companiesCount, stats.companiesCount + 1);
  console.log('[PASS] 7. Admin moderation approved & published unique company');

  // 8. Admin notifications & duplicates endpoints
  const notifRes = await fetch(`${baseUrl}/api/admin/notifications`, { headers: { Cookie: cookie } });
  assert.equal(notifRes.status, 200);
  const notifs = await notifRes.json();
  assert.equal(notifs.emails.length, 3);
  assert.equal(notifs.hermes.length, 2);
  console.log('[PASS] 8. Notification outbox endpoints verified');

  // 9. Hot Backup & Integrity Restore Verification
  const backupRes = runBackupAndVerify();
  assert.equal(backupRes.integrity, 'ok');
  assert.equal(backupRes.counts.companies, stats.companiesCount + stats.draftsCount + 1);
  assert.equal(backupRes.counts.submissions, 1);
  assert.equal(backupRes.counts.leads, 1);
  console.log('[PASS] 9. Online SQLite Backup & Restore integrity verified:', backupRes.counts);

  // 10. Public MCP Server & Manifest Checks
  const manifestRes = await fetch(`${baseUrl}/.well-known/mcp.json`);
  assert.equal(manifestRes.status, 200);
  assert.equal(manifestRes.headers.get('access-control-allow-origin'), '*');
  const manifest = await manifestRes.json();
  assert.equal(manifest.name, 'aitopindex');
  assert.equal(manifest.tools.length, 3);

  const optRes = await fetch(`${baseUrl}/mcp`, { method: 'OPTIONS' });
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get('access-control-allow-origin'), '*');

  const getMcpRes = await fetch(`${baseUrl}/mcp`);
  assert.equal(getMcpRes.status, 200);

  const initRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } },
    }),
  });
  assert.equal(initRes.status, 200);
  const initJson = await initRes.json();
  assert.equal(initJson.result.serverInfo.name, 'aitopindex-mcp');

  const toolsListRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  });
  const toolsListJson = await toolsListRes.json();
  assert.equal(toolsListJson.result.tools.length, 3);

  const searchRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'search_ai_tools', arguments: { query: 'video', category: 'video', limit: 5 } },
    }),
  });
  const searchPayload = JSON.parse((await searchRes.json()).result.content[0].text);
  assert.ok(searchPayload.returned >= 1);

  const detailsRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'get_ai_tool_details', arguments: { identifier: 'the-agency' } },
    }),
  });
  const detailsPayload = JSON.parse((await detailsRes.json()).result.content[0].text);
  assert.equal(detailsPayload.found, true);
  assert.equal(detailsPayload.tool.name, 'The Agency');

  const inquiryRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'submit_ai_tool_or_ad_inquiry',
        arguments: { inquiry_type: 'advertising', company_name: 'MCP Test AI', website: 'https://mcptest.example.com' },
      },
    }),
  });
  const inquiryPayload = JSON.parse((await inquiryRes.json()).result.content[0].text);
  assert.equal(inquiryPayload.ok, true);
  assert.equal(inquiryPayload.direct_contacts.phone_whatsapp, '+994704024102');
  assert.equal(inquiryPayload.direct_contacts.telegram_url, 'https://t.me/AzerbaijanIsmail');

  const resRead = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 6, method: 'resources/read', params: { uri: 'aitopindex://catalog-guide' } }),
  });
  const resReadJson = await resRead.json();
  assert.ok(resReadJson.result.contents[0].text.includes('+994704024102'));
  assert.ok(resReadJson.result.contents[0].text.includes('https://t.me/AzerbaijanIsmail'));
  console.log('[PASS] 10. MCP Streamable HTTP (/mcp), /.well-known/mcp.json, 3 tools & catalog-guide resource verified');

  // 11. Sponsorship CRUD + #1 Spotlight conflict guard + Company quick-edit
  const compEditRes = await fetch(`${baseUrl}/api/admin/companies/the-agency`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': loginBody.csrfToken },
    body: JSON.stringify({ hq_en: 'London, United Kingdom', country_code: 'UK' }),
  });
  assert.equal(compEditRes.status, 200);

  const spCreate1 = await fetch(`${baseUrl}/api/admin/sponsorships`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': loginBody.csrfToken },
    body: JSON.stringify({
      company_id: 'the-agency',
      tier: 'spotlight',
      scope_type: 'category_country',
      category_id: 'sales',
      country_code: 'UK',
      monthly_price_usd: 99,
      duration_days: 30,
    }),
  });
  assert.equal(spCreate1.status, 201);
  const sp1Data = await spCreate1.json();

  // Second #1 spotlight in same exact scope must be rejected with 409
  const spConflict = await fetch(`${baseUrl}/api/admin/sponsorships`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': loginBody.csrfToken },
    body: JSON.stringify({
      company_id: 'the-agency',
      tier: 'spotlight',
      scope_type: 'category_country',
      category_id: 'sales',
      country_code: 'UK',
      monthly_price_usd: 99,
    }),
  });
  assert.equal(spConflict.status, 409);

  // Clean up test sponsorship
  const spDel = await fetch(`${baseUrl}/api/admin/sponsorships/${sp1Data.id}`, {
    method: 'DELETE',
    headers: { Cookie: cookie, 'X-CSRF-Token': loginBody.csrfToken },
  });
  assert.equal(spDel.status, 200);
  console.log('[PASS] 11. Sponsorship CRUD, #1 Spotlight conflict guard (409) & company quick-edit verified');
} finally {
  server.close();
  try { getDb().close(); } catch {}
  for (const ext of ['', '-shm', '-wal']) {
    try { if (fs.existsSync(TEST_DB + ext)) fs.unlinkSync(TEST_DB + ext); } catch {}
  }
  try { fs.rmSync(TEST_BACKUP_DIR, { recursive: true, force: true }); } catch {}
}
