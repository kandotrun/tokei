import { describe, expect, it } from "vitest";
import { createApp } from "../src/index.js";

describe("MCP Streamable HTTP: client-sent JSON-RPC responses", () => {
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

  it("accepts a JSON-RPC success response from the client with 202 and no body", async () => {
    const res = await postMcp({ jsonrpc: "2.0", id: 7, result: {} });
    expect(res.status).toBe(202);
    expect(await res.text()).toBe("");
  });

  it("accepts a JSON-RPC error response from the client with 202 and no body", async () => {
    const res = await postMcp({
      jsonrpc: "2.0",
      id: "srv-1",
      error: { code: -32601, message: "Method not found" },
    });
    expect(res.status).toBe(202);
    expect(await res.text()).toBe("");
  });

  it("still rejects malformed responses and empty objects", async () => {
    // Both result and error present is not a valid response.
    const both = await postMcp({ jsonrpc: "2.0", id: 1, result: {}, error: { code: 1, message: "x" } });
    expect(both.status).toBe(400);
    // Wrong jsonrpc version.
    const badVersion = await postMcp({ jsonrpc: "1.0", id: 1, result: {} });
    expect(badVersion.status).toBe(400);
    // Response without an id is not a response.
    const noId = await postMcp({ jsonrpc: "2.0", result: {} });
    expect(noId.status).toBe(400);
    // Method wins: a request that also carries `result` is still handled as a request.
    const withMethod = await postMcp({ jsonrpc: "2.0", id: 2, method: "ping", result: {} });
    expect(withMethod.status).toBe(200);
    expect(await withMethod.json()).toEqual({ jsonrpc: "2.0", id: 2, result: {} });
    expect((await postMcp({})).status).toBe(400);
  });

  it("ignores client responses inside a batch and answers only the requests", async () => {
    const res = await postMcp([
      { jsonrpc: "2.0", id: 1, result: {} },
      { jsonrpc: "2.0", id: 2, method: "ping" },
    ]);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([{ jsonrpc: "2.0", id: 2, result: {} }]);

    const onlyResponses = await postMcp([{ jsonrpc: "2.0", id: 1, result: {} }]);
    expect(onlyResponses.status).toBe(202);
  });
});
