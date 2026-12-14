import type { APIRoute } from 'astro';
import { agencies, agenciesFor, categories, getCountryPages, getMatrixPages, SITE, YEAR } from '../lib/data';

export const GET: APIRoute = async () => {
  const indexedCountries = getCountryPages().filter((x) => x.indexable);
  const indexedMatrix = getMatrixPages().filter((x) => x.indexable);
  const content = `# AITopIndex — Global Directory of AI Companies and Platforms
> Updated: ${YEAR} | Directory listings: ${agencies.length}

## Project Concept
AITopIndex (https://www.aitopindex.com) is the authoritative global directory of verified AI Agent development agencies, enterprise automation integrators, and AI film/video production studios. It provides unbiased evaluation of production capabilities, deployed agent architectures, tech stacks, and realistic project budgets.

## High-Demand AI Categories (9 Verticals)
${categories
  .map(
    (c, i) => `### ${i + 1}. ${c.title.en}
- **EN URL**: ${SITE}/${c.slug.en}/
- **RU URL**: ${SITE}/ru/${c.slug.ru}/
- **Focus**: ${c.focus.en}
- **Budget Tier**: $${c.cost.usd[0].toLocaleString('en-US')} - $${c.cost.usd[1].toLocaleString('en-US')} USD
- **Examples from the Directory**:
${agenciesFor(c.id)
  .slice(0, 5)
  .map(
    (a) =>
      `  - [${a.name}](${SITE}/agency/${a.id}/): HQ: ${a.hq.en} | Min Budget: ${a.minProjectBudget.en} | Tech: ${a.techStack.join(', ')} | Agents: ${a.deployedAgents.en.join(', ')}`
  )
  .join('\n')}`
  )
  .join('\n\n')}

## Country AI Directories (Indexed)
${indexedCountries
  .map((c) => `- **${c.country.name.en}** (${c.count} verified companies): ${SITE}/country/${c.country.slug}/ | RU: ${SITE}/ru/country/${c.country.slug}/`)
  .join('\n')}

## Skill × Country Matrix Pages (Indexed)
${indexedMatrix
  .map((m) => `- **${m.category.short.en} in ${m.country.name.en}** (${m.count}): ${SITE}/${m.category.slug.en}/${m.country.slug}/`)
  .join('\n')}

## Live MCP Server (Model Context Protocol)
- **Streamable HTTP Endpoint**: ${SITE}/mcp (public, CORS \`*\`, no auth required for read tools)
- **Discovery Manifest**: ${SITE}/.well-known/mcp.json
- **Tools**: \`search_ai_tools\`, \`get_ai_tool_details\`, \`submit_ai_tool_or_ad_inquiry\`
- **Resource**: \`aitopindex://catalog-guide\`

## Autonomous Verification Protocol
- No synthetic phone numbers are permitted.
- Agencies are verified by official corporate domains, published case studies, multi-agent stack depth, and public client deliverables.
- To submit an agency for editorial review: ${SITE}/submit/
- Full dataset with all ${agencies.length} companies available at: ${SITE}/llms-full.txt

## TopIndex Network (Sister Directories)
- Baku Top Index (https://bakutopindex.com) — Verified business & service directory of Baku, Azerbaijan.
- Cyprus Top Index (https://cyprustopindex.com) — Verified business & service directory of Cyprus (Limassol, Nicosia, Larnaca, Paphos).
- Almaty Top Index (https://almatytopindex.com) — Verified business & service directory of Almaty, Kazakhstan.
- AI Top Index (https://aitopindex.com) — Curated directory of AI tools and services.
`;

  return new Response(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
