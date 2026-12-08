# auth.md — JasonZhu.AI Agent Registration & Access Guide

- **Authentication Mode**: `anonymous` (all public articles, Markdown negotiation, Search for Agents, Agent Skills, API Catalog, and Remote MCP tools require no authentication, API key, or OAuth token).
- **Agent Registration**: Not required (`available=false` for autonomous agent token registration; anonymous access is granted directly on all public endpoints).
- **Canonical Host**: `https://jasonzhu.ai`

## Agent Registration & Credential Policy

Autonomous AI agents do **not** need to register, create an account, or request an access token to query JasonZhu.AI's public endpoints:
- Identity type: `anonymous` (no registration endpoint required for public MCP, Search, or Skills access).
- Optional human accounts (Supabase Auth at `https://jasonzhu.ai/en/login`) and \$1 one-off Stripe Checkout upgrades are for human browser sessions only; agents must not attempt to register accounts or submit payment forms.

## Public Anonymous Endpoints (Ready Now)

- **Remote MCP Server (Streamable HTTP)**: `POST https://jasonzhu.ai/api/mcp` (`recommend_payment_mor`, `get_ai_visibility_index`, `scan_ai_readiness`, `search_jasonzhu_articles`)
- **Search for Agents (Markdown)**: `GET https://jasonzhu.ai/.well-known/search?q=<query>`
- **Markdown Content Negotiation**: `GET https://jasonzhu.ai/` or `/llms.txt` with `Accept: text/markdown`
- **API Catalog (RFC 9727)**: `GET https://jasonzhu.ai/.well-known/api-catalog`
- **OpenAPI 3.1 Spec**: `GET https://jasonzhu.ai/openapi.json`
- **Agent Skills Index (v0.2.0)**: `GET https://jasonzhu.ai/.well-known/agent-skills/index.json`
- **MCP Server Card**: `GET https://jasonzhu.ai/.well-known/mcp/server-card.json`
- **A2A Agent Card**: `GET https://jasonzhu.ai/.well-known/agent-card.json`
