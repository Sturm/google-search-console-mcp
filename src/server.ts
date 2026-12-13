import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { SearchConsoleClient } from "./client.js";
import { listProperties, listSitemaps, querySearchAnalytics } from "./tools.js";

const dimensions = z.enum(["query", "page", "country", "device", "date", "hour", "searchAppearance"]);
const searchTypes = z.enum(["web", "image", "video", "news", "discover", "googleNews"]);
const operators = z.enum(["equals", "notEquals", "contains", "notContains", "includingRegex", "excludingRegex"]);

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };

export function createServer(client: SearchConsoleClient): McpServer {
  const server = new McpServer({ name: "google-search-console", version: "0.1.1" });

  server.registerTool(
    "list_properties",
    {
      description:
        "List the Search Console properties this service account can read. Each property is a site URL such as https://example.com/ or sc-domain:example.com.",
      inputSchema: {},
      annotations: readOnly,
    },
    async () => listProperties(client),
  );

  server.registerTool(
    "query_search_analytics",
    {
      description:
        "Query clicks, impressions, CTR, and average position for one Search Console property. Performance data is usually a few days behind. The default row limit is 25 and the maximum is 1000. This server cannot inspect URLs.",
      inputSchema: {
        siteUrl: z
          .string()
          .describe("Property exactly as Search Console shows it, including a trailing slash or the sc-domain: prefix."),
        startDate: z.string().describe("First day, YYYY-MM-DD, in the Search Console reporting timezone."),
        endDate: z.string().describe("Last day, YYYY-MM-DD."),
        dimensions: z
          .array(dimensions)
          .max(7)
          .optional()
          .describe("Group rows by these dimensions. Omit them for one combined row."),
        rowLimit: z.number().int().min(1).max(1000).optional().describe("Rows to return. Default 25, maximum 1000."),
        startRow: z.number().int().min(0).optional().describe("Zero-based offset for the next page of rows."),
        type: searchTypes.optional().describe("Search type. Default web."),
        filters: z
          .array(
            z.object({
              dimension: dimensions,
              operator: operators,
              expression: z.string(),
            }),
          )
          .max(8)
          .optional()
          .describe("Filters combined with AND."),
      },
      annotations: readOnly,
    },
    async (input) => querySearchAnalytics(client, input),
  );

  server.registerTool(
    "list_sitemaps",
    {
      description: "List sitemaps Search Console knows for one property, including error and warning counts.",
      inputSchema: {
        siteUrl: z.string().describe("Property exactly as Search Console shows it."),
        sitemapIndex: z.string().optional().describe("Optional sitemap index URL. Limits the list to sitemaps under that index."),
      },
      annotations: readOnly,
    },
    async (input) => listSitemaps(client, input),
  );

  return server;
}
