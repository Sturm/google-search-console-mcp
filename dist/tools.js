import { publicError } from "./auth.js";
import { SearchConsoleError } from "./client.js";
import { QueryError, parseAnalyticsQuery, siteUrlOf } from "./query.js";
export async function listProperties(client) {
    return run(async () => ({ properties: await client.listSites() }));
}
export async function querySearchAnalytics(client, input) {
    return run(async () => {
        const query = parseAnalyticsQuery(input);
        const result = await client.queryAnalytics(query);
        return {
            siteUrl: query.siteUrl,
            startDate: query.startDate,
            endDate: query.endDate,
            dimensions: query.dimensions,
            type: query.type,
            rowLimit: query.rowLimit,
            startRow: query.startRow,
            ...result,
        };
    });
}
export async function listSitemaps(client, input) {
    return run(async () => {
        const record = inputRecord(input);
        const siteUrl = siteUrlOf(record.siteUrl);
        const sitemapIndex = record.sitemapIndex;
        if (sitemapIndex !== undefined && (typeof sitemapIndex !== "string" || sitemapIndex.trim() === "")) {
            throw new QueryError("sitemapIndex must be the URL of a sitemap index.");
        }
        return { siteUrl, sitemaps: await client.listSitemaps(siteUrl, sitemapIndex) };
    });
}
async function run(load) {
    try {
        return { content: [{ type: "text", text: JSON.stringify(await load(), null, 2) }] };
    }
    catch (error) {
        if (error instanceof QueryError || error instanceof SearchConsoleError) {
            return { isError: true, content: [{ type: "text", text: error.message }] };
        }
        return { isError: true, content: [{ type: "text", text: publicError(error) }] };
    }
}
function inputRecord(input) {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new QueryError("The tool input must be an object.");
    }
    return input;
}
