import { describe, expect, it } from "vitest";
import { createApp } from "../src/index.js";

describe("MCP JSON-RPC 2.0 batch requests and method validation", () => {
  const app = createApp({ useCache: false });

  async function postMcp(body: unknown) {
    return app.request("/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify(body),
    });
  }

  it("executes mixed notification + request JSON-RPC batches in order", async () => {
    const res = await postMcp([
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: "ping-1", method: "ping" },
      { jsonrpc: "2.0", id: 2, method: "tools/list" },
      {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "list_presets", arguments: { category: "wages" } },
      },
    ]);

    expect(res.status).toBe(200);
    const body = (await res.json()) as Array<{
      jsonrpc: "2.0";
      id: string | number | null;
      result?: { tools?: unknown[]; content?: Array<{ text: string }> };
      error?: { code: number };
    }>;
    expect(Array.isArray(body)).toBe(true);
    expect(body).toHaveLength(3);
    expect(body[0]).toEqual({ jsonrpc: "2.0", id: "ping-1", result: {} });
    expect(body[1]?.id).toBe(2);
    expect(body[1]?.result?.tools).toHaveLength(4);
    expect(body[2]?.id).toBe(3);
    expect(body[2]?.result?.content?.[0]?.text).toContain("min_wage");
  });

  it("returns 202 for notification-only batches and 400 -32600 for empty batches", async () => {
    const notifOnly = await postMcp([
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", method: "notifications/cancelled" },
    ]);
    expect(notifOnly.status).toBe(202);
    expect(await notifOnly.text()).toBe("");

    const emptyBatch = await postMcp([]);
    expect(emptyBatch.status).toBe(400);
    expect(await emptyBatch.json()).toMatchObject({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600 },
    });
  });

  it("isolates invalid items inside a batch and rejects empty method strings", async () => {
    const batchRes = await postMcp([
      null,
      { jsonrpc: "2.0", id: { bad: 1 }, method: "ping" },
      { jsonrpc: "2.0", id: 10, method: "" },
      { jsonrpc: "2.0", id: 11, method: "ping" },
    ]);

    expect(batchRes.status).toBe(200);
    const batch = (await batchRes.json()) as Array<{
      jsonrpc: "2.0";
      id: string | number | null;
      result?: unknown;
      error?: { code: number };
    }>;
    expect(batch).toHaveLength(4);
    expect(batch[0]).toMatchObject({ jsonrpc: "2.0", id: null, error: { code: -32600 } });
    expect(batch[1]).toMatchObject({ jsonrpc: "2.0", id: null, error: { code: -32600 } });
    expect(batch[2]).toMatchObject({ jsonrpc: "2.0", id: 10, error: { code: -32600 } });
    expect(batch[3]).toEqual({ jsonrpc: "2.0", id: 11, result: {} });

    const emptyMethodSingle = await postMcp({ jsonrpc: "2.0", id: 20, method: "" });
    expect(emptyMethodSingle.status).toBe(400);
    expect(await emptyMethodSingle.json()).toMatchObject({
      jsonrpc: "2.0",
      id: 20,
      error: { code: -32600 },
    });
  });
});
