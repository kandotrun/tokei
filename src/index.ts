import { Hono } from "hono";
import {
  type ClientOptions,
  fetchCompareRegions,
  fetchStatSeries,
  searchIndicators,
  UPSTREAM_BASE,
} from "./client.js";
import {
  formatCompareRegionsMarkdown,
  formatIndicatorsMarkdown,
  formatPresetsMarkdown,
  formatRegionsMarkdown,
  formatStatSeriesMarkdown,
} from "./format.js";
import { renderHomeHtml } from "./html.js";
import {
  handleMcpJsonRpc,
  MCP_SKILLS_EXTENSION,
  MCP_TOOLS,
} from "./mcp.js";
import { CATEGORY_LABELS, filterPresetsByCategory } from "./presets.js";
import { REGIONS, resolveRegion, resolveRegions } from "./regions.js";
import { SKILL_MD, SKILL_NAME, SKILL_URI, SKILL_URL } from "./skill.js";

export function createApp(clientOptions?: ClientOptions): Hono {
  const app = new Hono();

  // Open CORS for browser clients, MCP inspectors, and AI tools
  app.use("*", async (c, next) => {
    if (c.req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS, DELETE",
          "Access-Control-Allow-Headers":
            "Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
          "Access-Control-Max-Age": "86400",
        },
      });
    }
    await next();
    c.header("Access-Control-Allow-Origin", "*");
    c.header("Access-Control-Allow-Methods", "GET, POST, HEAD, OPTIONS, DELETE");
    c.header(
      "Access-Control-Allow-Headers",
      "Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
    );
  });

  function wantsMarkdown(c: { req: { query: (k: string) => string | undefined; header: (k: string) => string | undefined } }, explicitMd = false): boolean {
    if (explicitMd) return true;
    const fmt = c.req.query("format")?.toLowerCase();
    if (fmt === "md" || fmt === "markdown") return true;
    if (fmt === "json") return false;
    const accept = c.req.header("accept") ?? "";
    return accept.includes("text/markdown");
  }

  function wantsJson(c: { req: { query: (k: string) => string | undefined; header: (k: string) => string | undefined } }): boolean {
    const fmt = c.req.query("format")?.toLowerCase();
    if (fmt === "json") return true;
    const accept = c.req.header("accept") ?? "";
    return accept.includes("application/json") && !accept.includes("text/html");
  }

  // Root: Japanese HTML docs or API directory JSON
  app.get("/", (c) => {
    if (wantsJson(c)) {
      return c.json({
        service: "tokei.2-38.com",
        description:
          "Token-efficient Japanese MIC Statistics Dashboard API & SEP-2640 Read-Only MCP Server",
        upstream: UPSTREAM_BASE,
        mcp: {
          endpoint: "https://tokei.2-38.com/mcp",
          discovery: "https://tokei.2-38.com/.well-known/mcp.json",
          skill: SKILL_URL,
          transport: "streamable-http",
          auth: "none",
          readOnly: true,
        },
        endpoints: {
          presets: "/v1/presets",
          stats: "/v1/stats/:indicator?region=全国&limit=12",
          compare: "/v1/compare?indicator=min_wage&regions=東京都,大阪府,広島県",
          indicators: "/v1/indicators?q=消費者物価&limit=15",
          regions: "/v1/regions",
          skill: "/skill.md",
          health: "/health",
        },
      });
    }
    return c.html(renderHomeHtml());
  });

  // Health
  app.get("/health", (c) =>
    c.json({
      ok: true,
      service: "tokei.2-38.com",
      upstream: UPSTREAM_BASE,
    }),
  );

  // Skill Markdown (exact skills/tokei-mcp/SKILL.md bytes)
  const serveSkill = (c: { text: (text: string, status?: 200, headers?: Record<string, string>) => Response }) =>
    c.text(SKILL_MD, 200, {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    });
  app.get("/skill.md", serveSkill);
  app.get("/SKILL.md", serveSkill);

  // MCP Discovery
  app.get("/.well-known/mcp.json", (c) =>
    c.json({
      name: "tokei-mcp",
      endpoint: "https://tokei.2-38.com/mcp",
      transport: "streamable-http",
      auth: "none",
      readOnly: true,
      extensions: [MCP_SKILLS_EXTENSION],
      skills: [
        {
          name: SKILL_NAME,
          uri: SKILL_URI,
          url: SKILL_URL,
        },
      ],
      repository: "https://github.com/kandotrun/tokei",
      feedback: {
        url: "https://kan.2-38.com/feedback",
        skillUrl: "https://kan.2-38.com/SKILL.md",
        mcpEndpoint: "https://kan.2-38.com/mcp",
        project: "kandotrun/tokei",
      },
      tools: MCP_TOOLS.map((t) => ({
        name: t.name,
        description: t.description,
      })),
    }),
  );

  // REST: Curated presets
  app.get("/v1/presets", (c) => {
    const category = c.req.query("category");
    const presets = filterPresetsByCategory(category);
    if (wantsMarkdown(c)) {
      return c.text(formatPresetsMarkdown(presets, category), 200, {
        "Content-Type": "text/markdown; charset=utf-8",
      });
    }
    return c.json({
      categories: CATEGORY_LABELS,
      count: presets.length,
      presets,
    });
  });

  // REST: Regions
  app.get("/v1/regions", (c) => {
    if (wantsMarkdown(c)) {
      return c.text(formatRegionsMarkdown(), 200, {
        "Content-Type": "text/markdown; charset=utf-8",
      });
    }
    return c.json({
      count: REGIONS.length,
      regions: REGIONS.map(({ code, name, shortName, romaji }) => ({
        code,
        name,
        shortName,
        romaji,
      })),
    });
  });

  // REST: Stats time-series (supports :indicator and :indicator.md)
  app.get("/v1/stats/:indicator", async (c) => {
    const rawParam = c.req.param("indicator");
    const explicitMd = rawParam.toLowerCase().endsWith(".md");
    const indicator = explicitMd ? rawParam.slice(0, -3) : rawParam;
    const regionParam = c.req.query("region");
    const region = resolveRegion(regionParam);
    if (!region) {
      return c.json(
        {
          error: `Unknown region "${regionParam}". Use 全国, a prefecture name/romaji, or a 5-digit region code.`,
        },
        400,
      );
    }

    const limitParam = c.req.query("limit");
    const limit = limitParam ? Number(limitParam) : 12;
    if (!Number.isFinite(limit) || limit < 1) {
      return c.json({ error: "Invalid limit parameter; expected positive integer." }, 400);
    }

    const cycle = c.req.query("cycle");
    const seasonal = c.req.query("seasonal");

    try {
      const result = await fetchStatSeries(
        { indicator, region, limit, cycle, seasonal },
        clientOptions,
      );
      if (wantsMarkdown(c, explicitMd)) {
        return c.text(formatStatSeriesMarkdown(result), 200, {
          "Content-Type": "text/markdown; charset=utf-8",
        });
      }
      return c.json(result);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const status = message.startsWith("Unknown indicator") ? 400 : 502;
      return c.json({ error: message }, status);
    }
  });

  // REST: Multi-region comparison
  app.get("/v1/compare", async (c) => {
    const indicator = c.req.query("indicator")?.trim() ?? "";
    const regionsParam = c.req.query("regions")?.trim() ?? "";
    if (!indicator || !regionsParam) {
      return c.json(
        {
          error:
            "Both `indicator` and `regions` query parameters are required (e.g. ?indicator=min_wage&regions=東京都,大阪府,広島県).",
        },
        400,
      );
    }

    const { regions, invalid } = resolveRegions(regionsParam);
    if (invalid.length > 0) {
      return c.json({ error: `Unknown regions: ${invalid.join(", ")}` }, 400);
    }
    if (regions.length < 2 || regions.length > 10) {
      return c.json({ error: "Please specify between 2 and 10 unique regions." }, 400);
    }

    const cycle = c.req.query("cycle");
    const seasonal = c.req.query("seasonal");

    try {
      const result = await fetchCompareRegions(
        { indicator, regions, cycle, seasonal },
        clientOptions,
      );
      if (wantsMarkdown(c)) {
        return c.text(formatCompareRegionsMarkdown(result), 200, {
          "Content-Type": "text/markdown; charset=utf-8",
        });
      }
      return c.json(result);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const status = message.startsWith("Unknown indicator") ? 400 : 502;
      return c.json({ error: message }, status);
    }
  });

  // REST: Search all ~5,800 official indicators
  app.get("/v1/indicators", async (c) => {
    const query = c.req.query("q") ?? c.req.query("query") ?? "";
    const limitParam = c.req.query("limit");
    const limit = limitParam ? Number(limitParam) : 15;
    if (!Number.isFinite(limit) || limit < 1) {
      return c.json({ error: "Invalid limit parameter; expected positive integer." }, 400);
    }

    try {
      const result = await searchIndicators(query, limit, clientOptions);
      if (wantsMarkdown(c)) {
        return c.text(
          formatIndicatorsMarkdown(
            query,
            result.totalMatches,
            result.totalIndicators,
            result.items,
          ),
          200,
          { "Content-Type": "text/markdown; charset=utf-8" },
        );
      }
      return c.json({
        query,
        totalMatches: result.totalMatches,
        totalIndicators: result.totalIndicators,
        count: result.items.length,
        indicators: result.items,
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      return c.json({ error: message }, 502);
    }
  });

  // MCP Streamable HTTP endpoint (stateless)
  app.post("/mcp", async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json(
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error: invalid JSON" },
        },
        400,
      );
    }

    const { status, response } = await handleMcpJsonRpc(body, clientOptions);
    if (status === 202 || !response) {
      return c.body(null, 202);
    }
    return c.json(response, status as 200 | 400);
  });

  app.get("/mcp", (c) =>
    c.json(
      {
        error: "Method Not Allowed: use POST /mcp with JSON-RPC 2.0 (stateless Streamable HTTP).",
      },
      405,
      { Allow: "POST, DELETE, OPTIONS" },
    ),
  );

  app.delete("/mcp", (c) => c.body(null, 204));

  return app;
}

const app = createApp();
export default app;
