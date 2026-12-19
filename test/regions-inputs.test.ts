import { expect, it } from "vitest";
import { resolveRegions } from "../src/regions.js";

it("parse full-width commas in regional comparisons", () => {
  expect(resolveRegions("東京，大阪").regions.map((r) => r.code)).toEqual(["13000", "27000"]);
  expect(resolveRegions(["東京，大阪", "東京都"]).regions).toHaveLength(2);
});
