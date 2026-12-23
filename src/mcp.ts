import {
  type ClientOptions,
  fetchCompareRegions,
  fetchStatSeries,
  searchIndicators,
} from "./client.js";
import {
  formatCompareRegionsMarkdown,
  formatIndicatorsMarkdown,
  formatPresetsMarkdown,
  formatStatSeriesMarkdown,
} from "./format.js";
import { filterPresetsByCategory } from "./presets.js";
import { resolveRegion, resolveRegions } from "./regions.js";
import {
  getSkillMetadata,
  SKILL_DESCRIPTION,
  SKILL_MD,
  SKILL_NAME,
  SKILL_URI,
  SKILL_VERSION,
} from "./skill.js";

export const MCP_PROTOCOL_VERSION = "2025-03-26";
export const MCP_SERVER_NAME = "tokei-mcp";
export const MCP_SERVER_VERSION = SKILL_VERSION;
export const MCP_SKILLS_EXTENSION = "io.modelcontextprotocol/skills";
export const MCP_SKILLS_TTL_MS = 3_600_000;

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
  annotations: {
    readOnlyHint: true;
    openWorldHint: true;
  };
}

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: "get_stat",
    description:
      "Fetch Japanese MIC statistics time-series by preset slug, JP alias, or 19-digit code.",
    inputSchema: {
      type: "object",
      properties: {
        indicator: { type: "string", description: "Preset slug, JP alias, or 19-digit code" },
        region: { type: "string", description: "全国, prefecture name/romaji, or 5-digit code" },
        limit: { type: "integer", description: "Latest points (1-100, default 12)" },
      },
      required: ["indicator"],
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "compare_regions",
    description:
      "Compare latest official value across 2-10 prefectures/nationwide in a ranking table.",
    inputSchema: {
      type: "object",
      properties: {
        indicator: { type: "string", description: "Preset slug, JP alias, or 19-digit code" },
        regions: {
          type: "array",
          items: { type: "string" },
          description: "2-10 region names/romaji/codes",
        },
      },
      required: ["indicator", "regions"],
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "search_indicators",
    description: "Search ~5,800 MIC Statistics Dashboard indicators by JP/EN keywords.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Space-separated JP/EN keywords" },
        limit: { type: "integer", description: "Max results (1-50, default 15)" },
      },
      required: ["query"],
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "list_presets",
    description:
      "List curated Japanese statistics presets (population, births, prices, labor, wages, economy).",
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string", description: "Optional category filter" },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
];

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

function ok(id: string | number | null, result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id, result };
}

function err(
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown,
): JsonRpcResponse {
  return {
    jsonrpc: "2.0",
    id,
    error: data !== undefined ? { code, message, data } : { code, message },
  };
}

function textResult(text: string, isError = false) {
  return isError
    ? { content: [{ type: "text", text }], isError: true }
    : { content: [{ type: "text", text }] };
}

async function handleToolCall(
  name: string,
  args: Record<string, unknown>,
  options?: ClientOptions,
) {
  try {
    switch (name) {
      case "get_stat": {
        const indicator = typeof args.indicator === "string" ? args.indicator.trim() : "";
        if (!indicator) {
          return textResult("エラー: `indicator` を指定してください（例: `population`, `cpi_yoy`, `min_wage`, または19桁コード）。", true);
        }
        const regionInput = typeof args.region === "string" ? args.region : undefined;
        const region = resolveRegion(regionInput);
        if (!region) {
          return textResult(
            `エラー: 地域 "${regionInput}" を解釈できませんでした。都道府県名（例: 広島県、東京）、ローマ字（hiroshima）、全国、または5桁コード（34000）を指定してください。`,
            true,
          );
        }
        const limit =
          typeof args.limit === "number" && Number.isFinite(args.limit)
            ? args.limit
            : 12;
        const result = await fetchStatSeries({ indicator, region, limit }, options);
        return textResult(formatStatSeriesMarkdown(result));
      }

      case "compare_regions": {
        const indicator = typeof args.indicator === "string" ? args.indicator.trim() : "";
        if (!indicator) {
          return textResult("エラー: `indicator` を指定してください（例: `min_wage`, `population`, `tfr`）。", true);
        }
        const rawRegions = args.regions;
        const parsedRegions = Array.isArray(rawRegions)
          ? resolveRegions(rawRegions.map(String))
          : typeof rawRegions === "string"
            ? resolveRegions(rawRegions)
            : { regions: [], invalid: [] };

        if (parsedRegions.invalid.length > 0) {
          return textResult(
            `エラー: 不明な地域が含まれています: ${parsedRegions.invalid.join(", ")}`,
            true,
          );
        }
        if (parsedRegions.regions.length < 2 || parsedRegions.regions.length > 10) {
          return textResult(
            "エラー: `regions` は2〜10地域を指定してください（例: `[\"東京都\", \"大阪府\", \"広島県\"]`）。",
            true,
          );
        }
        const result = await fetchCompareRegions(
          { indicator, regions: parsedRegions.regions },
          options,
        );
        return textResult(formatCompareRegionsMarkdown(result));
      }

      case "search_indicators": {
        const query = typeof args.query === "string" ? args.query.trim() : "";
        if (!query) {
          return textResult("エラー: `query` に検索キーワードを指定してください（例: `消費者物価`, `GDP`, `宿泊`）。", true);
        }
        const limit =
          typeof args.limit === "number" && Number.isFinite(args.limit)
            ? args.limit
            : 15;
        const result = await searchIndicators(query, limit, options);
        return textResult(
          formatIndicatorsMarkdown(
            query,
            result.totalMatches,
            result.totalIndicators,
            result.items,
          ),
        );
      }

      case "list_presets": {
        const category = typeof args.category === "string" ? args.category : undefined;
        const presets = filterPresetsByCategory(category);
        return textResult(formatPresetsMarkdown(presets, category));
      }

      default:
        return null;
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return textResult(`エラー: ${message}`, true);
  }
}

function isClientJsonRpcResponse(msg: Record<string, unknown>): boolean {
  if (msg.jsonrpc !== "2.0" || msg.method !== undefined) return false;
  if (typeof msg.id !== "string" && typeof msg.id !== "number") return false;
  const hasResult = "result" in msg;
  const hasError = "error" in msg;
  return hasResult !== hasError;
}

async function handleSingleMcpMessage(
  body: unknown,
  options?: ClientOptions,
): Promise<{ status: number; response?: JsonRpcResponse }> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      status: 400,
      response: err(null, -32600, "Invalid Request: expected JSON-RPC 2.0 object"),
    };
  }

  const req = body as JsonRpcRequest;
  if (req?.id != null && typeof req.id !== "string" && typeof req.id !== "number") {
    return { status: 400, response: err(null, -32600, "Invalid Request: invalid id") };
  }
  // Streamable HTTP: a client may POST JSON-RPC *responses* (e.g. to server-initiated
  // requests such as ping). The spec requires 202 Accepted with no body for those.
  if (isClientJsonRpcResponse(body as Record<string, unknown>)) {
    return { status: 202 };
  }
  if (req.jsonrpc !== "2.0" || typeof req.method !== "string" || req.method.length === 0) {
    return {
      status: 400,
      response: err(req.id ?? null, -32600, "Invalid Request"),
    };
  }

  const isNotification = req.id === undefined;
  const id = req.id ?? null;
  const params =
    req.params && typeof req.params === "object" && !Array.isArray(req.params)
      ? req.params
      : {};

  if (isNotification) {
    // notifications/initialized, notifications/cancelled, etc.
    return { status: 202 };
  }

  switch (req.method) {
    case "initialize": {
      const requestedVersion =
        typeof params.protocolVersion === "string" && params.protocolVersion.trim()
          ? params.protocolVersion.trim()
          : MCP_PROTOCOL_VERSION;
      return {
        status: 200,
        response: ok(id, {
          protocolVersion: requestedVersion,
          capabilities: {
            tools: {},
            resources: {},
            extensions: {
              [MCP_SKILLS_EXTENSION]: {},
            },
          },
          serverInfo: {
            name: MCP_SERVER_NAME,
            version: MCP_SERVER_VERSION,
          },
          instructions:
            "Japan MIC Statistics Dashboard (read-only). Read skill://tokei-mcp/SKILL.md for presets, region codes, and usage.",
        }),
      };
    }

    case "ping":
      return { status: 200, response: ok(id, {}) };

    case "server/discover": {
      const skillMeta = await getSkillMetadata();
      return {
        status: 200,
        response: ok(id, {
          serverInfo: {
            name: MCP_SERVER_NAME,
            version: MCP_SERVER_VERSION,
          },
          endpoint: "https://tokei.2-38.com/mcp",
          transport: "streamable-http",
          auth: "none",
          readOnly: true,
          extensions: [MCP_SKILLS_EXTENSION],
          tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
          skills: [skillMeta],
        }),
      };
    }

    case "tools/list":
      return {
        status: 200,
        response: ok(id, { tools: MCP_TOOLS }),
      };

    case "tools/call": {
      const name = typeof params.name === "string" ? params.name : "";
      const args =
        params.arguments &&
        typeof params.arguments === "object" &&
        !Array.isArray(params.arguments)
          ? (params.arguments as Record<string, unknown>)
          : {};
      const toolResult = await handleToolCall(name, args, options);
      if (toolResult === null) {
        return {
          status: 200,
          response: err(id, -32602, `Unknown tool: ${name}`),
        };
      }
      return { status: 200, response: ok(id, toolResult) };
    }

    case "skills/list": {
      const skillMeta = await getSkillMetadata();
      return {
        status: 200,
        response: ok(id, {
          resultType: "complete",
          ttlMs: MCP_SKILLS_TTL_MS,
          cacheScope: "public",
          skills: [skillMeta],
        }),
      };
    }

    case "skills/get": {
      const name = typeof params.name === "string" ? params.name.trim() : "";
      const uri = typeof params.uri === "string" ? params.uri.trim() : "";
      const matched =
        (name && name === SKILL_NAME) ||
        (uri && uri === SKILL_URI);
      if (!matched) {
        return {
          status: 200,
          response: err(id, -32002, `Skill not found: ${name || uri || "(empty)"}`),
        };
      }
      const skillMeta = await getSkillMetadata();
      return {
        status: 200,
        response: ok(id, {
          resultType: "complete",
          skill: {
            ...skillMeta,
            content: SKILL_MD,
          },
        }),
      };
    }

    case "resources/list":
      return {
        status: 200,
        response: ok(id, {
          resources: [
            {
              uri: SKILL_URI,
              name: SKILL_NAME,
              description: SKILL_DESCRIPTION,
              mimeType: "text/markdown",
            },
          ],
        }),
      };

    case "resources/read": {
      const uri = typeof params.uri === "string" ? params.uri.trim() : "";
      if (uri !== SKILL_URI) {
        return {
          status: 200,
          response: err(id, -32002, `Resource not found: ${uri || "(empty)"}`),
        };
      }
      return {
        status: 200,
        response: ok(id, {
          contents: [
            {
              uri: SKILL_URI,
              mimeType: "text/markdown",
              text: SKILL_MD,
            },
          ],
        }),
      };
    }

    default:
      return {
        status: 200,
        response: err(id, -32601, `Method not found: ${req.method}`),
      };
  }
}

export async function handleMcpJsonRpc(
  body: unknown,
  options?: ClientOptions,
): Promise<{ status: number; response?: JsonRpcResponse | JsonRpcResponse[] }> {
  if (Array.isArray(body)) {
    if (body.length === 0) {
      return {
        status: 400,
        response: err(null, -32600, "Invalid Request: empty batch array"),
      };
    }

    const responses: JsonRpcResponse[] = [];
    for (const item of body) {
      const outcome = await handleSingleMcpMessage(item, options);
      if (outcome.response !== undefined) {
        responses.push(outcome.response);
      }
    }
    if (responses.length === 0) {
      return { status: 202 };
    }
    return { status: 200, response: responses };
  }

  return handleSingleMcpMessage(body, options);
}
