import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_ROW_LIMIT, parseAnalyticsQuery, QueryError, toApiBody } from "../src/query.ts";

const base = { siteUrl: "https://example.com/", startDate: "2026-01-01", endDate: "2026-01-28" };

test("uses a small default row limit and encodes the API body", () => {
  const query = parseAnalyticsQuery({ ...base, dimensions: ["query", "page"] });
  assert.equal(query.rowLimit, 25);
  assert.equal(query.type, "web");
  assert.deepEqual(toApiBody(query), {
    startDate: "2026-01-01",
    endDate: "2026-01-28",
    rowLimit: 25,
    startRow: 0,
    type: "web",
    dimensions: ["query", "page"],
  });
});

test("keeps filters and a domain property", () => {
  const query = parseAnalyticsQuery({
    siteUrl: "sc-domain:example.com",
    startDate: "2026-02-01",
    endDate: "2026-02-01",
    type: "image",
    rowLimit: 1000,
    startRow: 25,
    filters: [{ dimension: "country", operator: "equals", expression: "usa" }],
  });
  const body = toApiBody(query);
  assert.equal(body.rowLimit, MAX_ROW_LIMIT);
  assert.deepEqual(body.dimensionFilterGroups, [
    { groupType: "and", filters: [{ dimension: "country", operator: "equals", expression: "usa" }] },
  ]);
});

test("rejects a row limit above the cap, a bad date, and a repeated dimension", () => {
  assert.throws(() => parseAnalyticsQuery({ ...base, rowLimit: 1001 }), QueryError);
  assert.throws(() => parseAnalyticsQuery({ ...base, startDate: "2026-02-31" }), /real calendar date/);
  assert.throws(() => parseAnalyticsQuery({ ...base, endDate: "2025-12-01" }), /on or before/);
  assert.throws(() => parseAnalyticsQuery({ ...base, dimensions: ["query", "query"] }), /more than once/);
  assert.throws(() => parseAnalyticsQuery({ ...base, siteUrl: "example.com" }), /sc-domain/);
});
