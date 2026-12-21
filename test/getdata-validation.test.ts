import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fetchCompareRegions, fetchStatSeries, resetClientCache } from "../src/client.js";
import { createApp } from "../src/index.js";
import { resolveRegion, resolveRegions } from "../src/regions.js";

function jsonResp(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function healthyPopulationResponse(regionCode = "34000"): Response {
  return jsonResp({
    GET_STATS: {
      RESULT: { status: "0" },
      STATISTICAL_DATA: {
        TABLE_INF: { STAT_NAME: { "@code": "00200524", $: "人口推計" } },
        CLASS_INF: {
          CLASS_OBJ: [
            { "@id": "indicator", CLASS: { "@code": "0201010000000010000", "@name": "総人口（総数）" } },
            { "@id": "unit", CLASS: { "@code": "090", $: "人" } },
          ],
        },
        DATA_INF: {
          DATA_OBJ: [
            {
              VALUE: {
                "@indicator": "0201010000000010000",
                "@unit": "090",
                "@regionCode": regionCode,
                "@time": "2025CY00",
                "@cycle": "3",
                "@isSeasonal": "1",
                "@isProvisional": "0",
                $: "2682786",
              },
            },
          ],
        },
      },
    },
  });
}

describe("getData upstream RESULT.status validation and Edge cache poisoning guard", () => {
  const originalCaches = (globalThis as unknown as { caches?: unknown }).caches;

  beforeEach(() => {
    resetClientCache();
  });

  afterEach(() => {
    (globalThis as unknown as { caches?: unknown }).caches = originalCaches;
  });

  it("throws on non-0/non-1 MIC getData RESULT status without issuing a national fallback or returning HTTP 200", async () => {
    let calls = 0;
    const fetchImpl: typeof fetch = async () => {
      calls++;
      return jsonResp({
        GET_STATS: {
          RESULT: { status: "100", errorMsg: "システムメンテナンス中" },
        },
      });
    };

    const hiroshima = resolveRegion("広島県")!;
    await expect(
      fetchStatSeries({ indicator: "population", region: hiroshima }, { fetchImpl, useCache: false }),
    ).rejects.toThrow(/Upstream MIC API error \(100\): システムメンテナンス中/);
    // Must not waste a second fallback request to national 00000 on an upstream error.
    expect(calls).toBe(1);

    // Non-string errorMsg must preserve the upstream status error instead of throwing a TypeError.
    const numericErrFetch: typeof fetch = async () =>
      jsonResp({ GET_STATS: { RESULT: { status: "100", errorMsg: 123 } } });
    await expect(
      fetchStatSeries({ indicator: "population", region: hiroshima }, { fetchImpl: numericErrFetch, useCache: false }),
    ).rejects.toThrow(/Upstream MIC API returned status 100/);

    const { regions } = resolveRegions("東京都,大阪府");
    await expect(
      fetchCompareRegions({ indicator: "min_wage", regions }, { fetchImpl, useCache: false }),
    ).rejects.toThrow(/Upstream MIC API error \(100\): システムメンテナンス中/);

    const app = createApp({ fetchImpl, useCache: false });
    const restRes = await app.request("/v1/stats/population?region=広島県");
    expect(restRes.status).toBe(502);
    const restBody = (await restRes.json()) as { error: string };
    expect(restBody.error).toContain("システムメンテナンス中");

    const mcpRes = await app.request("/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "get_stat", arguments: { indicator: "population", region: "広島県" } },
      }),
    });
    const mcpBody = (await mcpRes.json()) as {
      result: { isError?: boolean; content: Array<{ text: string }> };
    };
    expect(mcpBody.result.isError).toBe(true);
    expect(mcpBody.result.content[0]?.text).toContain("システムメンテナンス中");
  });

  it("never writes getData error payloads to Edge cache and ignores poisoned cache entries", async () => {
    const store = new Map<string, Response>();
    let putCalls = 0;
    const fakeCache = {
      async match(req: Request): Promise<Response | undefined> {
        const hit = store.get(req.url);
        return hit ? hit.clone() : undefined;
      },
      async put(req: Request, res: Response): Promise<void> {
        putCalls++;
        store.set(req.url, res.clone());
      },
    };
    (globalThis as unknown as { caches?: unknown }).caches = { default: fakeCache };

    let fetchCalls = 0;
    const fetchImpl: typeof fetch = async () => {
      fetchCalls++;
      if (fetchCalls === 1) {
        return jsonResp({
          GET_STATS: { RESULT: { status: "200", errorMsg: "一時障害" } },
        });
      }
      return healthyPopulationResponse("34000");
    };

    const hiroshima = resolveRegion("広島県")!;
    await expect(
      fetchStatSeries({ indicator: "population", region: hiroshima }, { fetchImpl, useCache: true }),
    ).rejects.toThrow(/一時障害/);
    expect(putCalls).toBe(0);

    // Pre-populate cache with a poisoned error response and verify it is ignored and replaced.
    const dataUrl =
      "https://dashboard.e-stat.go.jp/api/1.0/Json/getData?Lang=JP&IndicatorCode=0201010000000010000&RegionCode=34000&MetaGetFlg=Y";
    store.set(dataUrl, jsonResp({ GET_STATS: { RESULT: { status: "100", errorMsg: "stale error" } } }));

    const recovered = await fetchStatSeries(
      { indicator: "population", region: hiroshima },
      { fetchImpl, useCache: true },
    );
    expect(fetchCalls).toBe(2);
    expect(putCalls).toBe(1);
    expect(recovered.observations[0]?.value).toBe("2682786");
  });
});
