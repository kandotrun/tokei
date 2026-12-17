import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  type IndicatorSummary,
  parseIndicatorBaseYear,
  rankIndicators,
  resetClientCache,
} from "../src/client.js";
import { createApp } from "../src/index.js";
import { MCP_SKILLS_EXTENSION, MCP_TOOLS } from "../src/mcp.js";
import { filterPresetsByCategory, PRESETS, resolveIndicator } from "../src/presets.js";
import { REGIONS, resolveRegion, resolveRegions } from "../src/regions.js";
import { getSkillMetadata, SKILL_MD, SKILL_NAME, SKILL_URI } from "../src/skill.js";
import {
  formatCycle,
  formatSeasonal,
  formatTimeCode,
  formatValueWithUnit,
  timeSortKey,
} from "../src/time.js";

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function makeMockFetch(): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = new URL(typeof input === "string" ? input : input.toString());

    if (url.pathname.endsWith("/getIndicatorInfo")) {
      return jsonResponse({
        GET_META_INDICATOR_INF: {
          RESULT: { status: "0" },
          METADATA_INF: {
            CLASS_INF: {
              CLASS_OBJ: [
                {
                  "@code": "0703010501010030000",
                  "@name": "（前年同月比）消費者物価指数（総合）2020年基準",
                  CLASS: [
                    {
                      "@unit": "%",
                      "@statName": "消費者物価指数",
                      "@toDate": "99991200",
                      cycle: { "@code": "1", "@name": "月" },
                      RegionalRank: { "@code": "2", "@name": "全国（日本）" },
                    },
                  ],
                },
                {
                  "@code": "0705020501000010000",
                  "@name": "国内総生産（支出側）（実質）2020年基準",
                  CLASS: {
                    "@unit": "10億円",
                    "@statName": "国民経済計算",
                    "@toDate": "99994Q00",
                    cycle: { "@code": "2", "@name": "四半期" },
                    RegionalRank: { "@code": "2", "@name": "全国（日本）" },
                  },
                },
                {
                  "@code": "0302140000000010010",
                  "@name": "地域別最低賃金",
                  CLASS: [
                    {
                      "@unit": "円",
                      "@statName": "地域別最低賃金",
                      "@toDate": "9999FY00",
                      cycle: { "@code": "4", "@name": "年度" },
                      RegionalRank: { "@code": "3", "@name": "都道府県" },
                    },
                  ],
                },
              ],
            },
          },
        },
      });
    }

    if (url.pathname.endsWith("/getData")) {
      const code = url.searchParams.get("IndicatorCode") ?? "";
      const region = url.searchParams.get("RegionCode") ?? "";

      // Minimum wage multi-region comparison
      if (code === "0302140000000010010" && region.includes(",")) {
        return jsonResponse({
          GET_STATS: {
            RESULT: { status: "0" },
            STATISTICAL_DATA: {
              TABLE_INF: { STAT_NAME: [{ "@code": "00200502", $: "地域別最低賃金" }] },
              CLASS_INF: {
                CLASS_OBJ: [
                  { "@id": "indicator", CLASS: [{ "@code": code, "@name": "地域別最低賃金" }] },
                  { "@id": "unit", CLASS: [{ "@code": "116", $: "円" }] },
                ],
              },
              DATA_INF: {
                DATA_OBJ: [
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "116",
                      "@regionCode": "34000",
                      "@time": "2023FY00",
                      "@cycle": "4",
                      "@isSeasonal": "1",
                      "@isProvisional": "0",
                      $: "970",
                    },
                  },
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "116",
                      "@regionCode": "34000",
                      "@time": "2024FY00",
                      "@cycle": "4",
                      "@isSeasonal": "1",
                      "@isProvisional": "0",
                      $: "1020",
                    },
                  },
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "116",
                      "@regionCode": "13000",
                      "@time": "2024FY00",
                      "@cycle": "4",
                      "@isSeasonal": "1",
                      "@isProvisional": "0",
                      $: "1163",
                    },
                  },
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "116",
                      "@regionCode": "27000",
                      "@time": "2024FY00",
                      "@cycle": "4",
                      "@isSeasonal": "1",
                      "@isProvisional": "0",
                      $: "1114",
                    },
                  },
                ],
              },
            },
          },
        });
      }

      // Population for Hiroshima (single object STAT_NAME test + CY00)
      if (code === "0201010000000010000" && region === "34000") {
        return jsonResponse({
          GET_STATS: {
            RESULT: { status: "0" },
            STATISTICAL_DATA: {
              TABLE_INF: { STAT_NAME: { "@code": "00200524", $: "人口推計" } },
              CLASS_INF: {
                CLASS_OBJ: [
                  { "@id": "indicator", CLASS: { "@code": code, "@name": "総人口（総数）" } },
                  { "@id": "unit", CLASS: { "@code": "090", $: "人" } },
                ],
              },
              DATA_INF: {
                DATA_OBJ: [
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "090",
                      "@regionCode": "34000",
                      "@time": "2024CY00",
                      "@cycle": "3",
                      "@isSeasonal": "1",
                      "@isProvisional": "0",
                      $: "2714000",
                    },
                  },
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "090",
                      "@regionCode": "34000",
                      "@time": "2025CY00",
                      "@cycle": "3",
                      "@isSeasonal": "1",
                      "@isProvisional": "1",
                      $: "2682786",
                    },
                  },
                ],
              },
            },
          },
        });
      }

      // National-only CPI: 34000 returns status 1 (no data), 00000 returns monthly data
      if (code === "0703010501010030000" && region === "34000") {
        return jsonResponse({
          GET_STATS: {
            RESULT: { status: "1", errorMsg: "該当データはありませんでした。" },
          },
        });
      }
      if (code === "0703010501010030000" && region === "00000") {
        return jsonResponse({
          GET_STATS: {
            RESULT: { status: "0" },
            STATISTICAL_DATA: {
              TABLE_INF: { STAT_NAME: [{ "@code": "00200573", $: "消費者物価指数" }] },
              CLASS_INF: {
                CLASS_OBJ: [
                  { "@id": "unit", CLASS: [{ "@code": "001", $: "%" }] },
                ],
              },
              DATA_INF: {
                DATA_OBJ: [
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "001",
                      "@regionCode": "00000",
                      "@time": "20260900",
                      "@cycle": "1",
                      "@isSeasonal": "1",
                      "@isProvisional": "0",
                      $: "2.3",
                    },
                  },
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "001",
                      "@regionCode": "00000",
                      "@time": "20261000",
                      "@cycle": "1",
                      "@isSeasonal": "1",
                      "@isProvisional": "0",
                      $: "2.4",
                    },
                  },
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "001",
                      "@regionCode": "00000",
                      "@time": "2025CY00",
                      "@cycle": "3",
                      "@isSeasonal": "1",
                      "@isProvisional": "0",
                      $: "3.2",
                    },
                  },
                ],
              },
            },
          },
        });
      }

      // Quarterly GDP test (seasonally adjusted)
      if (code === "0705020501000010000" && region === "00000") {
        return jsonResponse({
          GET_STATS: {
            RESULT: { status: "0" },
            STATISTICAL_DATA: {
              TABLE_INF: { STAT_NAME: [{ "@code": "00100409", $: "国民経済計算" }] },
              CLASS_INF: {
                CLASS_OBJ: [
                  { "@id": "unit", CLASS: [{ "@code": "122", $: "10億円" }] },
                ],
              },
              DATA_INF: {
                DATA_OBJ: [
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "122",
                      "@regionCode": "00000",
                      "@time": "20262Q00",
                      "@cycle": "2",
                      "@isSeasonal": "2",
                      "@isProvisional": "0",
                      $: "605000.0",
                    },
                  },
                  {
                    VALUE: {
                      "@indicator": code,
                      "@unit": "122",
                      "@regionCode": "00000",
                      "@time": "20263Q00",
                      "@cycle": "2",
                      "@isSeasonal": "2",
                      "@isProvisional": "0",
                      $: "604383.0",
                    },
                  },
                ],
              },
            },
          },
        });
      }

      return jsonResponse({
        GET_STATS: { RESULT: { status: "1", errorMsg: "該当データはありませんでした。" } },
      });
    }

    return new Response("Not Found", { status: 404 });
  }) as typeof fetch;
}

describe("regions", () => {
  it("contains 全国 + all 47 prefectures (48 total)", () => {
    expect(REGIONS).toHaveLength(48);
    expect(REGIONS[0]?.code).toBe("00000");
    expect(REGIONS[1]?.code).toBe("01000");
    expect(REGIONS[47]?.code).toBe("47000");
  });

  it("normalizes Japanese names, short names, romaji, aliases, and 5-digit codes", () => {
    expect(resolveRegion()?.code).toBe("00000");
    expect(resolveRegion("全国")?.code).toBe("00000");
    expect(resolveRegion("japan")?.code).toBe("00000");
    expect(resolveRegion("広島")?.code).toBe("34000");
    expect(resolveRegion("広島県")?.code).toBe("34000");
    expect(resolveRegion("Hiroshima")?.code).toBe("34000");
    expect(resolveRegion("hiroshima-ken")?.code).toBe("34000");
    expect(resolveRegion("３４０００")?.code).toBe("34000");
    expect(resolveRegion("東京")?.code).toBe("13000");
    expect(resolveRegion("Tokyo")?.code).toBe("13000");
    expect(resolveRegion("京都")?.code).toBe("26000");
    expect(resolveRegion("kyoto")?.code).toBe("26000");
    expect(resolveRegion("gifu")?.code).toBe("21000");
    expect(resolveRegion("13100")?.code).toBe("13100");
    expect(resolveRegion("Atlantis")).toBeNull();
  });

  it("resolves and deduplicates multi-region lists", () => {
    const res = resolveRegions("東京都, 大阪府、hiroshima 13000");
    expect(res.invalid).toEqual([]);
    expect(res.regions.map((r) => r.code)).toEqual(["13000", "27000", "34000"]);

    const bad = resolveRegions(["東京", "存在しない県"]);
    expect(bad.regions.map((r) => r.code)).toEqual(["13000"]);
    expect(bad.invalid).toEqual(["存在しない県"]);
  });
});

describe("presets", () => {
  it("resolves slugs, Japanese aliases, and 19-digit indicator codes", () => {
    expect(PRESETS.length).toBeGreaterThanOrEqual(12);
    expect(resolveIndicator("population")?.code).toBe("0201010000000010000");
    expect(resolveIndicator("総人口")?.code).toBe("0201010000000010000");
    expect(resolveIndicator("消費者物価")?.code).toBe("0703010501010030000");
    expect(resolveIndicator("コアCPI")?.code).toBe("0703010501010030010");
    expect(resolveIndicator("最低賃金")?.code).toBe("0302140000000010010");
    expect(resolveIndicator("実質GDP")?.code).toBe("0705020501000010000");
    expect(resolveIndicator("0101010000000010010")?.kind).toBe("code");
    expect(resolveIndicator("nonexistent_metric")).toBeNull();
  });

  it("filters presets by English or Japanese category", () => {
    expect(filterPresetsByCategory("prices").every((p) => p.category === "prices")).toBe(true);
    expect(filterPresetsByCategory("物価").length).toBeGreaterThan(0);
    expect(filterPresetsByCategory("economy").some((p) => p.slug === "gdp_real")).toBe(true);
  });
});

describe("time & value formatting", () => {
  it("formats CY, FY, monthly, quarterly, and half-year time codes", () => {
    expect(formatTimeCode("2025CY00")).toBe("2025年");
    expect(formatTimeCode("2025FY00")).toBe("2025年度");
    expect(formatTimeCode("20261000")).toBe("2026年10月");
    expect(formatTimeCode("20260100")).toBe("2026年1月");
    expect(formatTimeCode("20263Q00")).toBe("2026年Q3");
    expect(formatTimeCode("2026Q100")).toBe("2026年Q1");
    expect(formatTimeCode("20261H00")).toBe("2026年上期");
    expect(formatCycle("1")).toBe("月次");
    expect(formatCycle("4")).toBe("年度");
    expect(formatSeasonal("2")).toBe("季節調整値");
  });

  it("orders half-years by closing month, after quarters and before yearly totals", () => {
    const periods = ["20262Q00", "2026H100", "20260700", "20264Q00", "20262H00", "2026CY00"];
    const keys = periods.map(timeSortKey);
    expect(keys.every((key, i) => i === 0 || key > keys[i - 1]!)).toBe(true);
    expect(timeSortKey("20261h00")).toBe(timeSortKey("2026H100"));
    expect(timeSortKey(" 2026h200 ")).toBe(timeSortKey("20262H00"));
  });

  it("sorts time codes chronologically and formats numbers with units", () => {
    expect(timeSortKey("20261000")).toBeGreaterThan(timeSortKey("20260900"));
    expect(timeSortKey("20263Q00")).toBeGreaterThan(timeSortKey("20262Q00"));
    expect(timeSortKey("2025CY00")).toBeGreaterThan(timeSortKey("2024CY00"));
    expect(formatValueWithUnit("122690000", "人")).toBe("122,690,000 人");
    expect(formatValueWithUnit("2.4", "%")).toBe("2.4%");
    expect(formatValueWithUnit("604383.0", "10億円")).toBe("604,383.0 10億円");
    expect(formatValueWithUnit("1.14", "")).toBe("1.14");
  });
});

describe("SEP-2640 SKILL.md byte-for-byte sync & digest", () => {
  it("matches skills/tokei-mcp/SKILL.md byte-for-byte with src/skill.ts", async () => {
    const diskPath = resolve(process.cwd(), "skills/tokei-mcp/SKILL.md");
    const diskBytes = readFileSync(diskPath);
    const memBytes = Buffer.from(SKILL_MD, "utf8");
    expect(memBytes.equals(diskBytes)).toBe(true);

    const expectedSha = createHash("sha256").update(diskBytes).digest("hex");
    const meta = await getSkillMetadata();
    expect(meta.name).toBe(SKILL_NAME);
    expect(meta.uri).toBe(SKILL_URI);
    expect(meta.digest).toBe(`sha256:${expectedSha}`);
    expect(meta.byteLength).toBe(diskBytes.byteLength);
  });
});

describe("REST API & MCP server (offline mocked upstream)", () => {
  beforeEach(() => {
    resetClientCache();
  });

  const makeApp = () => createApp({ fetchImpl: makeMockFetch(), useCache: false });

  it("serves HTML docs on GET / and JSON directory on Accept: application/json", async () => {
    const app = makeApp();
    const htmlRes = await app.request("/");
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.headers.get("content-type")).toContain("text/html");
    const html = await htmlRes.text();
    expect(html).toContain("tokei.2-38.com");
    expect(html).toContain("SEP-2640");
    expect(html).toContain("npx skills add kandotrun/tokei");
    expect(html).toContain("統計ダッシュボード");

    const jsonRes = await app.request("/", {
      headers: { Accept: "application/json" },
    });
    expect(jsonRes.status).toBe(200);
    const dir = (await jsonRes.json()) as { service: string; mcp: { endpoint: string } };
    expect(dir.service).toBe("tokei.2-38.com");
    expect(dir.mcp.endpoint).toBe("https://tokei.2-38.com/mcp");
  });

  it("serves /health, /skill.md, /SKILL.md, /.well-known/mcp.json, and CORS", async () => {
    const app = makeApp();

    const health = await app.request("/health");
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({
      ok: true,
      service: "tokei.2-38.com",
      upstream: "https://dashboard.e-stat.go.jp/api/1.0/Json",
    });

    for (const path of ["/skill.md", "/SKILL.md"]) {
      const res = await app.request(path);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/markdown");
      expect(await res.text()).toBe(SKILL_MD);
    }

    const discRes = await app.request("/.well-known/mcp.json");
    expect(discRes.status).toBe(200);
    const disc = (await discRes.json()) as {
      endpoint: string;
      transport: string;
      auth: string;
      readOnly: boolean;
      extensions: string[];
      skills: Array<{ name: string; uri: string; url: string }>;
      repository: string;
      tools: Array<{ name: string }>;
    };
    expect(disc.endpoint).toBe("https://tokei.2-38.com/mcp");
    expect(disc.transport).toBe("streamable-http");
    expect(disc.auth).toBe("none");
    expect(disc.readOnly).toBe(true);
    expect(disc.extensions).toContain(MCP_SKILLS_EXTENSION);
    expect(disc.skills[0]).toEqual({
      name: "tokei-mcp",
      uri: "skill://tokei-mcp/SKILL.md",
      url: "https://tokei.2-38.com/skill.md",
    });
    expect(disc.repository).toBe("https://github.com/kandotrun/tokei");
    expect(disc.tools.map((t) => t.name)).toEqual([
      "get_stat",
      "compare_regions",
      "search_indicators",
      "list_presets",
    ]);

    const opt = await app.request("/mcp", { method: "OPTIONS" });
    expect(opt.status).toBe(204);
    expect(opt.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("serves REST /v1/presets, /v1/regions, /v1/stats, /v1/compare, and /v1/indicators", async () => {
    const app = makeApp();

    const presetsMd = await app.request("/v1/presets?format=md");
    expect(presetsMd.status).toBe(200);
    expect(await presetsMd.text()).toContain("population");

    const regionsRes = await app.request("/v1/regions");
    const regionsJson = (await regionsRes.json()) as { count: number };
    expect(regionsJson.count).toBe(48);

    // Stats .md for Hiroshima population
    const popRes = await app.request("/v1/stats/population.md?region=広島県&limit=5");
    expect(popRes.status).toBe(200);
    expect(popRes.headers.get("content-type")).toContain("text/markdown");
    const popMd = await popRes.text();
    expect(popMd).toContain("広島県 (34000)");
    expect(popMd).toContain("2025年");
    expect(popMd).toContain("2,682,786 人 (概算)");

    // National-only fallback when querying CPI for Hiroshima
    const cpiRes = await app.request("/v1/stats/cpi_yoy?region=広島県&format=md");
    expect(cpiRes.status).toBe(200);
    const cpiMd = await cpiRes.text();
    expect(cpiMd).toContain("全国 (00000)");
    expect(cpiMd).toContain("広島県 (34000) のデータはこの指標では未提供");
    expect(cpiMd).toContain("2026年10月");
    expect(cpiMd).toContain("2.4%");

    // Multi-region comparison sorted descending
    const cmpRes = await app.request(
      "/v1/compare?indicator=min_wage&regions=広島県,東京都,大阪府&format=md",
    );
    expect(cmpRes.status).toBe(200);
    const cmpMd = await cmpRes.text();
    const tokyoIdx = cmpMd.indexOf("東京都 (13000)");
    const osakaIdx = cmpMd.indexOf("大阪府 (27000)");
    const hiroshimaIdx = cmpMd.indexOf("広島県 (34000)");
    expect(tokyoIdx).toBeGreaterThan(-1);
    expect(tokyoIdx).toBeLessThan(osakaIdx);
    expect(osakaIdx).toBeLessThan(hiroshimaIdx);
    expect(cmpMd).toContain("1,163 円");

    // Indicator search (JP & EN expansion)
    const searchRes = await app.request("/v1/indicators?q=gdp+実質&limit=5");
    expect(searchRes.status).toBe(200);
    const searchJson = (await searchRes.json()) as {
      totalMatches: number;
      indicators: Array<{ code: string }>;
    };
    expect(searchJson.totalMatches).toBe(1);
    expect(searchJson.indicators[0]?.code).toBe("0705020501000010000");
  });

  it("keeps MCP tools/list compact (<= 1,800 chars) with readOnly hints", async () => {
    const app = makeApp();
    const serialized = JSON.stringify({ tools: MCP_TOOLS });
    expect(serialized.length).toBeLessThanOrEqual(1800);

    const res = await app.request("/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    });
    expect(res.status).toBe(200);
    const payload = (await res.json()) as { result: { tools: typeof MCP_TOOLS } };
    expect(JSON.stringify(payload.result).length).toBeLessThanOrEqual(1800);
    expect(payload.result.tools).toHaveLength(4);
    for (const tool of payload.result.tools) {
      expect(tool.annotations.readOnlyHint).toBe(true);
      expect(tool.annotations.openWorldHint).toBe(true);
    }
  });

  it("handles MCP initialize, notifications, server/discover, SEP-2640 skills & resources, and all 4 tools", async () => {
    const app = makeApp();
    const postMcp = (body: unknown) =>
      app.request("/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify(body),
      });

    // initialize
    const initRes = await postMcp({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-03-26" },
    });
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as {
      result: {
        capabilities: { extensions: Record<string, unknown> };
        instructions: string;
      };
    };
    expect(initJson.result.capabilities.extensions[MCP_SKILLS_EXTENSION]).toEqual({});
    expect(initJson.result.instructions).toContain(SKILL_URI);

    // notification -> 202
    const notifRes = await postMcp({
      jsonrpc: "2.0",
      method: "notifications/initialized",
    });
    expect(notifRes.status).toBe(202);

    // server/discover
    const discoverRes = await postMcp({
      jsonrpc: "2.0",
      id: 3,
      method: "server/discover",
    });
    expect(discoverRes.status).toBe(200);
    const discoverJson = (await discoverRes.json()) as {
      result: { extensions: string[]; skills: Array<{ name: string; digest: string }> };
    };
    expect(discoverJson.result.extensions).toContain(MCP_SKILLS_EXTENSION);
    expect(discoverJson.result.skills[0]?.name).toBe("tokei-mcp");

    // skills/list
    const skillMeta = await getSkillMetadata();
    const skillsListRes = await postMcp({
      jsonrpc: "2.0",
      id: 4,
      method: "skills/list",
    });
    const skillsListJson = (await skillsListRes.json()) as {
      result: {
        resultType: string;
        ttlMs: number;
        cacheScope: string;
        skills: Array<{ digest: string; byteLength: number }>;
      };
    };
    expect(skillsListJson.result.resultType).toBe("complete");
    expect(skillsListJson.result.ttlMs).toBeGreaterThan(0);
    expect(skillsListJson.result.cacheScope).toBe("public");
    expect(skillsListJson.result.skills[0]?.digest).toBe(skillMeta.digest);
    expect(skillsListJson.result.skills[0]?.byteLength).toBe(skillMeta.byteLength);

    // skills/get (found + -32002 missing)
    const skillGetRes = await postMcp({
      jsonrpc: "2.0",
      id: 5,
      method: "skills/get",
      params: { name: "tokei-mcp" },
    });
    const skillGetJson = (await skillGetRes.json()) as {
      result: { resultType: string; skill: { content: string } };
    };
    expect(skillGetJson.result.resultType).toBe("complete");
    expect(skillGetJson.result.skill.content).toBe(SKILL_MD);

    const skillMissRes = await postMcp({
      jsonrpc: "2.0",
      id: 6,
      method: "skills/get",
      params: { name: "unknown-skill" },
    });
    const skillMissJson = (await skillMissRes.json()) as { error: { code: number } };
    expect(skillMissJson.error.code).toBe(-32002);

    // resources/list & resources/read (+ -32002 missing)
    const resList = (await (
      await postMcp({ jsonrpc: "2.0", id: 7, method: "resources/list" })
    ).json()) as { result: { resources: Array<{ uri: string }> } };
    expect(resList.result.resources[0]?.uri).toBe(SKILL_URI);

    const resRead = (await (
      await postMcp({
        jsonrpc: "2.0",
        id: 8,
        method: "resources/read",
        params: { uri: SKILL_URI },
      })
    ).json()) as { result: { contents: Array<{ text: string }> } };
    expect(resRead.result.contents[0]?.text).toBe(SKILL_MD);

    const resMiss = (await (
      await postMcp({
        jsonrpc: "2.0",
        id: 9,
        method: "resources/read",
        params: { uri: "skill://missing/SKILL.md" },
      })
    ).json()) as { error: { code: number } };
    expect(resMiss.error.code).toBe(-32002);

    // Tool 1: get_stat
    const statCall = (await (
      await postMcp({
        jsonrpc: "2.0",
        id: 10,
        method: "tools/call",
        params: { name: "get_stat", arguments: { indicator: "gdp_real", limit: 2 } },
      })
    ).json()) as { result: { content: Array<{ type: string; text: string }>; structuredContent?: unknown } };
    expect(statCall.result.structuredContent).toBeUndefined();
    expect(statCall.result.content[0]?.text).toContain("604,383.0 10億円");
    expect(statCall.result.content[0]?.text).toContain("2026年Q3");

    // Tool 2: compare_regions
    const cmpCall = (await (
      await postMcp({
        jsonrpc: "2.0",
        id: 11,
        method: "tools/call",
        params: {
          name: "compare_regions",
          arguments: { indicator: "最低賃金", regions: ["広島県", "東京都", "大阪府"] },
        },
      })
    ).json()) as { result: { content: Array<{ text: string }>; structuredContent?: unknown } };
    expect(cmpCall.result.structuredContent).toBeUndefined();
    expect(cmpCall.result.content[0]?.text).toContain("| 1 | 東京都 (13000) |");

    // Tool 3: search_indicators
    const searchCall = (await (
      await postMcp({
        jsonrpc: "2.0",
        id: 12,
        method: "tools/call",
        params: { name: "search_indicators", arguments: { query: "消費者物価", limit: 5 } },
      })
    ).json()) as { result: { content: Array<{ text: string }> } };
    expect(searchCall.result.content[0]?.text).toContain("0703010501010030000");

    // Tool 4: list_presets
    const presetsCall = (await (
      await postMcp({
        jsonrpc: "2.0",
        id: 13,
        method: "tools/call",
        params: { name: "list_presets", arguments: { category: "wages" } },
      })
    ).json()) as { result: { content: Array<{ text: string }> } };
    expect(presetsCall.result.content[0]?.text).toContain("min_wage");
  });
});

describe("indicator search ranking", () => {
  const makeIndicator = (
    overrides: Partial<IndicatorSummary> & Pick<IndicatorSummary, "code" | "name">,
  ): IndicatorSummary => ({
    unit: "",
    statName: "",
    cycles: ["1"],
    regionalRanks: ["2"],
    toDate: "9999",
    ...overrides,
  });

  it("parses 4-digit base years including full-width digits", () => {
    expect(parseIndicatorBaseYear("国内総生産（支出側）（名目）2020年基準")).toBe(2020);
    expect(parseIndicatorBaseYear("消費者物価指数（総合）2025年基準")).toBe(2025);
    expect(parseIndicatorBaseYear("消費者物価指数（総合）２０１５年基準")).toBe(2015);
    expect(parseIndicatorBaseYear("地域別最低賃金")).toBeNull();
  });

  it("ranks 2020年基準 GDP series above 2015年基準 and 2005年基準 when searching 国内総生産", () => {
    const candidates: IndicatorSummary[] = [
      makeIndicator({
        code: "0705010201000010000",
        name: "国内総生産（支出側）（名目）2005年基準",
        statName: "国民経済計算",
        toDate: "20161Q00",
      }),
      makeIndicator({
        code: "0705010401000010000",
        name: "国内総生産（支出側）（名目）2015年基準",
        statName: "国民経済計算",
        toDate: "20253Q00",
      }),
      makeIndicator({
        code: "0705010001010010000",
        name: "国内総生産（支出側）（名目）（米ドル表示）",
        statName: "国民経済計算",
        toDate: "9999",
      }),
      makeIndicator({
        code: "0705010501000040000",
        name: "（前期比）国内総生産（支出側）（名目）2020年基準",
        statName: "国民経済計算",
        toDate: "9999",
      }),
      makeIndicator({
        code: "0705020501000040000",
        name: "（前期比）国内総生産（支出側）（実質）2020年基準",
        statName: "国民経済計算",
        toDate: "9999",
      }),
      makeIndicator({
        code: "0705010501000010000",
        name: "国内総生産（支出側）（名目）2020年基準",
        statName: "国民経済計算",
        toDate: "9999",
      }),
      makeIndicator({
        code: "0705020501000010000",
        name: "国内総生産（支出側）（実質）2020年基準",
        statName: "国民経済計算",
        toDate: "9999",
      }),
    ];

    const ranked = rankIndicators(candidates, "国内総生産", 10);
    const codes = ranked.items.map((i) => i.code);

    // Flagship 2020 presets come first, followed by other 2020 series, then no-base-year, then 2015, then 2005
    expect(codes.slice(0, 3)).toEqual([
      "0705010501000010000",
      "0705020501000010000",
      "0705020501000040000",
    ]);
    expect(codes.indexOf("0705010501000040000")).toBeLessThan(codes.indexOf("0705010001010010000"));
    expect(codes.indexOf("0705010001010010000")).toBeLessThan(codes.indexOf("0705010401000010000"));
    expect(codes.indexOf("0705010401000010000")).toBeLessThan(codes.indexOf("0705010201000010000"));
  });

  it("ranks 2025年基準 and 2020年基準 CPI series above 2015年基準, 2010年基準, and 2000年基準", () => {
    const candidates: IndicatorSummary[] = [
      makeIndicator({
        code: "0703010101010090000",
        name: "消費者物価指数（総合）2000年基準",
        statName: "消費者物価指数",
        toDate: "2006CY00",
      }),
      makeIndicator({
        // Intentionally open-ended toDate=9999 like upstream OECD-linked 2010 CPI
        code: "0703010301010090000",
        name: "消費者物価指数（総合）2010年基準",
        statName: "消費者物価指数",
        toDate: "9999",
      }),
      makeIndicator({
        code: "0703010401010090000",
        name: "消費者物価指数（総合）2015年基準",
        statName: "消費者物価指数",
        toDate: "2021CY00",
      }),
      makeIndicator({
        code: "0703010501010030000",
        name: "（前年同月比）消費者物価指数（総合）2020年基準",
        statName: "消費者物価指数",
        toDate: "9999",
      }),
      makeIndicator({
        code: "0703010501010090000",
        name: "消費者物価指数（総合）2020年基準",
        statName: "消費者物価指数",
        toDate: "9999",
      }),
      makeIndicator({
        code: "0703010601010090000",
        name: "消費者物価指数（総合）2025年基準",
        statName: "消費者物価指数",
        toDate: "9999",
      }),
    ];

    const ranked = rankIndicators(candidates, "消費者物価指数", 10);
    const codes = ranked.items.map((i) => i.code);

    // All 2025/2020 series must rank ahead of 2015, 2010, and 2000
    const modernMaxIdx = Math.max(
      codes.indexOf("0703010601010090000"),
      codes.indexOf("0703010501010090000"),
      codes.indexOf("0703010501010030000"),
    );
    const legacyMinIdx = Math.min(
      codes.indexOf("0703010401010090000"),
      codes.indexOf("0703010301010090000"),
      codes.indexOf("0703010101010090000"),
    );
    expect(modernMaxIdx).toBeLessThan(legacyMinIdx);
    expect(codes.indexOf("0703010401010090000")).toBeLessThan(codes.indexOf("0703010101010090000"));
  });

  it("orders non-preset base years strictly when match quality is equal: 2025 > 2020 > no-base-year > 2015 > 2010 > 2005 > 2000 > older", () => {
    const candidates: IndicatorSummary[] = [
      makeIndicator({ code: "9900000000000000001", name: "鉱工業生産指数 1995年基準" }),
      makeIndicator({ code: "9900000000000000002", name: "鉱工業生産指数 2000年基準" }),
      makeIndicator({ code: "9900000000000000003", name: "鉱工業生産指数 2005年基準" }),
      makeIndicator({ code: "9900000000000000004", name: "鉱工業生産指数 2010年基準" }),
      makeIndicator({ code: "9900000000000000005", name: "鉱工業生産指数 2015年基準" }),
      makeIndicator({ code: "9900000000000000006", name: "鉱工業生産指数（原指数）" }),
      makeIndicator({ code: "9900000000000000007", name: "鉱工業生産指数 2020年基準" }),
      makeIndicator({ code: "9900000000000000008", name: "鉱工業生産指数 2025年基準" }),
    ];

    const ranked = rankIndicators(candidates, "鉱工業生産指数", 10);
    expect(ranked.items.map((i) => i.name)).toEqual([
      "鉱工業生産指数 2025年基準",
      "鉱工業生産指数 2020年基準",
      "鉱工業生産指数（原指数）",
      "鉱工業生産指数 2015年基準",
      "鉱工業生産指数 2010年基準",
      "鉱工業生産指数 2005年基準",
      "鉱工業生産指数 2000年基準",
      "鉱工業生産指数 1995年基準",
    ]);
  });

  it("applies modern base-year ranking identically across REST /v1/indicators and MCP search_indicators", async () => {
    resetClientCache();
    const fetchMock: typeof fetch = async () =>
      jsonResponse({
        GET_META_INDICATOR_INF: {
          RESULT: { status: "0" },
          METADATA_INF: {
            CLASS_INF: {
              CLASS_OBJ: [
                {
                  "@code": "0705010201000010000",
                  "@name": "国内総生産（支出側）（名目）2005年基準",
                  CLASS: { "@unit": "10億円", "@statName": "国民経済計算", "@toDate": "20161Q00" },
                },
                {
                  "@code": "0705010401000010000",
                  "@name": "国内総生産（支出側）（名目）2015年基準",
                  CLASS: { "@unit": "10億円", "@statName": "国民経済計算", "@toDate": "20253Q00" },
                },
                {
                  "@code": "0705010501000010000",
                  "@name": "国内総生産（支出側）（名目）2020年基準",
                  CLASS: { "@unit": "10億円", "@statName": "国民経済計算", "@toDate": "99994Q00" },
                },
              ],
            },
          },
        },
      });
    const app = createApp({ fetchImpl: fetchMock, useCache: false });

    const restRes = await app.request("/v1/indicators?q=国内総生産&limit=3");
    expect(restRes.status).toBe(200);
    const restJson = (await restRes.json()) as { indicators: Array<{ code: string }> };
    expect(restJson.indicators.map((i) => i.code)).toEqual([
      "0705010501000010000",
      "0705010401000010000",
      "0705010201000010000",
    ]);

    const mcpRes = await app.request("/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 99,
        method: "tools/call",
        params: { name: "search_indicators", arguments: { query: "国内総生産", limit: 3 } },
      }),
    });
    expect(mcpRes.status).toBe(200);
    const mcpJson = (await mcpRes.json()) as { result: { content: Array<{ text: string }> } };
    const text = mcpJson.result.content[0]?.text ?? "";
    const idx2020 = text.indexOf("0705010501000010000");
    const idx2015 = text.indexOf("0705010401000010000");
    const idx2005 = text.indexOf("0705010201000010000");
    expect(idx2020).toBeGreaterThan(-1);
    expect(idx2020).toBeLessThan(idx2015);
    expect(idx2015).toBeLessThan(idx2005);
  });

  it("prioritizes curated preset indicators when equally relevant", () => {
    const candidates: IndicatorSummary[] = [
      // Lexicographically earlier non-preset code with identical name/base year
      makeIndicator({
        code: "0100000000000000001",
        name: "国内総生産（支出側）（実質）2020年基準",
        statName: "国民経済計算",
      }),
      // Curated preset code (gdp_real)
      makeIndicator({
        code: "0705020501000010000",
        name: "国内総生産（支出側）（実質）2020年基準",
        statName: "国民経済計算",
      }),
    ];

    const ranked = rankIndicators(candidates, "国内総生産", 5);
    expect(ranked.items[0]?.code).toBe("0705020501000010000");
    expect(ranked.items[1]?.code).toBe("0100000000000000001");
  });

  it("demotes discontinued/reference series and tie-breaks by shorter name then code", () => {
    const candidates: IndicatorSummary[] = [
      makeIndicator({ code: "9900000000000000001", name: "有効求人倍率（廃止）" }),
      makeIndicator({ code: "9900000000000000002", name: "有効求人倍率（更新停止）" }),
      makeIndicator({ code: "9900000000000000003", name: "有効求人倍率（参考）" }),
      makeIndicator({ code: "9900000000000000005", name: "有効求人倍率（季節調整済・詳細区分）" }),
      makeIndicator({ code: "9900000000000000004", name: "有効求人倍率（季節調整済）" }),
      makeIndicator({ code: "9900000000000000006", name: "有効求人倍率（原数値・全国）" }),
    ];

    const ranked = rankIndicators(candidates, "有効求人倍率", 10);
    expect(ranked.items.slice(0, 3).map((i) => i.code)).toEqual([
      "9900000000000000004", // shortest active regular name
      "9900000000000000006", // next shortest
      "9900000000000000005", // longest active regular name
    ]);
    // Discontinued/reference markers are all pushed to the bottom
    expect(ranked.items.slice(3).map((i) => i.code)).toEqual([
      "9900000000000000001",
      "9900000000000000003",
      "9900000000000000002",
    ]);
  });
});

it("groups explicitly signed statistic changes without losing precision", () => {
  expect(formatValueWithUnit("+12345.00", "%")).toBe("+12,345.00%");
  expect(formatValueWithUnit("+9007199254740993", "人")).toBe("+9,007,199,254,740,993 人");
});

it("sorts both quarterly code styles at the same quarter end", () => {
  for (const quarter of [1, 2, 3, 4]) {
    expect(timeSortKey(`2026q${quarter}00`)).toBe(timeSortKey(`2026${quarter}Q00`));
  }
});

it("resolves Tokyo-to and multi-word English region names in resolveRegions", () => {
  expect(resolveRegion("Tokyo-to")?.code).toBe("13000");
  expect(resolveRegion("Tokyo To")?.code).toBe("13000");
  expect(resolveRegion("kumamoto")?.code).toBe("43000");

  const fromCsv = resolveRegions("Tokyo Prefecture, Osaka Prefecture, Hiroshima Ken");
  expect(fromCsv.invalid).toEqual([]);
  expect(fromCsv.regions.map((r) => r.code)).toEqual(["13000", "27000", "34000"]);

  const fromArray = resolveRegions(["Tokyo Prefecture", "Kyoto Fu"]);
  expect(fromArray.invalid).toEqual([]);
  expect(fromArray.regions.map((r) => r.code)).toEqual(["13000", "26000"]);
});
