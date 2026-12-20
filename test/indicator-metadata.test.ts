import { beforeEach, describe, expect, it } from "vitest";
import { fetchAllIndicators, resetClientCache } from "../src/client.js";
import { createApp } from "../src/index.js";

function healthyIndicatorResponse(): Response {
  return new Response(
    JSON.stringify({
      GET_META_INDICATOR_INF: {
        RESULT: { status: "0" },
        METADATA_INF: {
          CLASS_INF: {
            CLASS_OBJ: [
              {
                "@code": "0302140000000010010",
                "@name": "地域別最低賃金",
                CLASS: [{ "@unit": "円", "@statName": "地域別最低賃金", "@toDate": "9999FY00" }],
              },
            ],
          },
        },
      },
    }),
    { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
  );
}

describe("fetchAllIndicators upstream validation and cache poisoning guard", () => {
  beforeEach(() => {
    resetClientCache();
  });

  it("rejects non-zero MIC RESULT status without caching an empty catalog", async () => {
    let calls = 0;
    const fetchImpl: typeof fetch = async () => {
      calls++;
      if (calls === 1) {
        return new Response(
          JSON.stringify({
            GET_META_INDICATOR_INF: {
              RESULT: { status: "100", errorMsg: "システムメンテナンス中" },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
        );
      }
      return healthyIndicatorResponse();
    };

    await expect(fetchAllIndicators({ fetchImpl, useCache: true })).rejects.toThrow(
      /Upstream MIC indicator metadata error \(100\): システムメンテナンス中/,
    );

    const recovered = await fetchAllIndicators({ fetchImpl, useCache: true });
    expect(calls).toBe(2);
    expect(recovered).toHaveLength(1);
    expect(recovered[0]?.code).toBe("0302140000000010010");
  });

  it("rejects empty indicator catalogs and non-JSON HTML error pages cleanly", async () => {
    const emptyFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          GET_META_INDICATOR_INF: {
            RESULT: { status: "0" },
            METADATA_INF: { CLASS_INF: { CLASS_OBJ: [] } },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
      );

    await expect(fetchAllIndicators({ fetchImpl: emptyFetch, useCache: true })).rejects.toThrow(
      /returned no indicators/,
    );

    const htmlFetch: typeof fetch = async () =>
      new Response("<html><body>503 Maintenance</body></html>", { status: 200 });

    const app = createApp({ fetchImpl: htmlFetch, useCache: true });
    const restRes = await app.request("/v1/indicators?q=最低賃金");
    expect(restRes.status).toBe(502);
    const body = (await restRes.json()) as { error: string };
    expect(body.error).toContain("non-JSON response");

    // Subsequent healthy request succeeds because nothing was poisoned in cache
    const healthy = await fetchAllIndicators({
      fetchImpl: async () => healthyIndicatorResponse(),
      useCache: true,
    });
    expect(healthy).toHaveLength(1);
  });
});
