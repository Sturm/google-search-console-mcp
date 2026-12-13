import assert from "node:assert/strict";
import { test } from "node:test";
import { createSearchConsoleClient, messageForStatus, type HttpRequest } from "../src/client.ts";
import { parseAnalyticsQuery } from "../src/query.ts";
import { listProperties, listSitemaps, querySearchAnalytics } from "../src/tools.ts";

const email = "bot@example.iam.gserviceaccount.com";

function fake(handler: HttpRequest): ReturnType<typeof createSearchConsoleClient> {
  return createSearchConsoleClient(handler, email);
}

test("lists properties from the sites resource", async () => {
  const client = fake(async (url) => {
    assert.equal(url, "https://www.googleapis.com/webmasters/v3/sites");
    return { status: 200, data: { siteEntry: [{ siteUrl: "https://example.com/", permissionLevel: "siteRestrictedUser" }] } };
  });
  const result = await listProperties(client);
  assert.equal(result.isError, undefined);
  assert.match(result.content[0]?.text ?? "", /https:\/\/example.com\//);
});

test("encodes the property and sends the query body", async () => {
  let seen = "";
  let body: unknown;
  const client = fake(async (url, init) => {
    seen = url;
    body = init.body;
    return {
      status: 200,
      data: {
        responseAggregationType: "byProperty",
        rows: [{ keys: ["openbot"], clicks: 3, impressions: 30, ctr: 0.1, position: 4.5 }],
      },
    };
  });
  const result = await querySearchAnalytics(
    client,
    { siteUrl: "https://example.com/", startDate: "2026-01-01", endDate: "2026-01-07", dimensions: ["query"] },
  );
  assert.equal(seen, "https://www.googleapis.com/webmasters/v3/sites/https%3A%2F%2Fexample.com%2F/searchAnalytics/query");
  assert.equal((body as { rowLimit: number }).rowLimit, 25);
  assert.match(result.content[0]?.text ?? "", /"clicks": 3/);
});

test("encodes a domain property when listing sitemaps", async () => {
  let seen = "";
  const client = fake(async (url) => {
    seen = url;
    return { status: 200, data: { sitemap: [{ path: "https://example.com/sitemap.xml", errors: 1, warnings: 0 }] } };
  });
  const result = await listSitemaps(client, { siteUrl: "sc-domain:example.com" });
  assert.equal(seen, "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Aexample.com/sitemaps");
  assert.match(result.content[0]?.text ?? "", /sitemap.xml/);
});

test("turns HTTP 403 into a message that names the service account email", async () => {
  const client = fake(async () => {
    throw Object.assign(new Error("forbidden"), { response: { status: 403 } });
  });
  const result = await listProperties(client);
  assert.equal(result.isError, true);
  assert.match(result.content[0]?.text ?? "", new RegExp(email));
  assert.match(messageForStatus(404, email), /trailing slash/);
});

test("does not call Google when the query is invalid", async () => {
  let calls = 0;
  const client = fake(async () => {
    calls += 1;
    return { status: 200, data: {} };
  });
  const result = await querySearchAnalytics(client, { siteUrl: "https://example.com/", startDate: "nope", endDate: "2026-01-01" });
  assert.equal(calls, 0);
  assert.equal(result.isError, true);
});

test("parseAnalyticsQuery is the same limit the client sends", () => {
  const query = parseAnalyticsQuery({
    siteUrl: "https://example.com/",
    startDate: "2026-01-01",
    endDate: "2026-01-02",
    rowLimit: 1000,
  });
  assert.equal(query.rowLimit, 1000);
});
