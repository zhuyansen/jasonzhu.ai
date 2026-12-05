import { NextResponse } from "next/server";

const SITE_URL = "https://jasonzhu.ai";

/**
 * RFC 9727 API Catalog served at /.well-known/api-catalog.
 * Lists jasonzhu.ai's live public agent & audit APIs with OpenAPI, docs, and status links.
 */
export async function GET() {
  const catalog = {
    linkset: [
      {
        anchor: `${SITE_URL}/.well-known/search`,
        "service-desc": [
          {
            href: `${SITE_URL}/openapi.json`,
            type: "application/openapi+json",
          },
        ],
        "service-doc": [
          {
            href: `${SITE_URL}/llms.txt`,
            type: "text/plain",
          },
        ],
        status: [
          {
            href: `${SITE_URL}/api/health`,
            type: "application/json",
          },
        ],
      },
      {
        anchor: `${SITE_URL}/api/mcp`,
        "service-desc": [
          {
            href: `${SITE_URL}/.well-known/mcp/server-card.json`,
            type: "application/json",
          },
        ],
        "service-doc": [
          {
            href: `${SITE_URL}/agents.md`,
            type: "text/markdown",
          },
        ],
        status: [
          {
            href: `${SITE_URL}/api/health`,
            type: "application/json",
          },
        ],
      },
      {
        anchor: `${SITE_URL}/api/entity-audit`,
        "service-desc": [
          {
            href: `${SITE_URL}/openapi.json`,
            type: "application/openapi+json",
          },
        ],
        "service-doc": [
          {
            href: `${SITE_URL}/en/geo/entity-checker`,
            type: "text/html",
          },
        ],
        status: [
          {
            href: `${SITE_URL}/api/health`,
            type: "application/json",
          },
        ],
      },
      {
        anchor: `${SITE_URL}/api/ai-readiness`,
        "service-desc": [
          {
            href: `${SITE_URL}/openapi.json`,
            type: "application/openapi+json",
          },
        ],
        "service-doc": [
          {
            href: `${SITE_URL}/en/go-global/ai-readiness`,
            type: "text/html",
          },
        ],
        status: [
          {
            href: `${SITE_URL}/api/health`,
            type: "application/json",
          },
        ],
      },
    ],
  };

  return new NextResponse(JSON.stringify(catalog, null, 2) + "\n", {
    status: 200,
    headers: {
      "Content-Type": "application/linkset+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
