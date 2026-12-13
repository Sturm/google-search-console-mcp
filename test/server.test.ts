import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createSearchConsoleClient } from "../src/client.ts";
import { createServer } from "../src/server.ts";

test("registers only the three read-only tools and calls the fake client", async () => {
  const search = createSearchConsoleClient(async () => {
    return { status: 200, data: { siteEntry: [{ siteUrl: "https://example.com/", permissionLevel: "siteRestrictedUser" }] } };
  }, "bot@example.iam.gserviceaccount.com");
  const server = createServer(search);
  const client = new Client({ name: "gsc-test", version: "0.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  const listed = await client.listTools();
  assert.deepEqual(
    listed.tools.map((tool) => tool.name).sort(),
    ["list_properties", "list_sitemaps", "query_search_analytics"],
  );
  for (const tool of listed.tools) {
    assert.equal(tool.annotations?.readOnlyHint, true);
    assert.equal(tool.annotations?.destructiveHint, false);
  }
  const result = await client.callTool({ name: "list_properties", arguments: {} });
  assert.equal(result.isError, undefined);
  const text = JSON.stringify(result.content);
  assert.match(text, /https:\/\/example.com\//);
  await client.close();
  await server.close();
});

test("the built program exits when the service account path is missing", () => {
  const result = spawnSync(process.execPath, ["dist/index.js"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "" },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /GSC_SERVICE_ACCOUNT_FILE is not set/);
  assert.equal(result.stdout, "");
});
