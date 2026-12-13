import { GoogleAuth } from "google-auth-library";
import { publicError } from "./auth.js";
import { toApiBody } from "./query.js";
export const SEARCH_CONSOLE_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const ROOT = "https://www.googleapis.com/webmasters/v3";
export class SearchConsoleError extends Error {
    constructor(message) {
        super(message);
        this.name = "SearchConsoleError";
    }
}
export function messageForStatus(status, clientEmail) {
    if (status === 401 || status === 403) {
        return `Google refused this request (HTTP ${status}). Add ${clientEmail} as a user on the Search Console property, and enable the Google Search Console API in the same Cloud project.`;
    }
    if (status === 404) {
        return "Search Console has no property for that site URL. Use the property exactly as Search Console shows it, including a trailing slash or the sc-domain: prefix.";
    }
    if (status === 400) {
        return "Search Console rejected the query (HTTP 400). Check the date range, dimensions, and filters.";
    }
    return `Search Console returned HTTP ${status}.`;
}
export function createSearchConsoleClient(request, clientEmail) {
    return {
        clientEmail,
        async listSites() {
            const data = await call(request, clientEmail, "GET", `${ROOT}/sites`);
            return parseSites(data);
        },
        async queryAnalytics(query) {
            const url = `${ROOT}/sites/${encodeURIComponent(query.siteUrl)}/searchAnalytics/query`;
            const data = await call(request, clientEmail, "POST", url, toApiBody(query));
            return parseAnalytics(data);
        },
        async listSitemaps(siteUrl, sitemapIndex) {
            const base = `${ROOT}/sites/${encodeURIComponent(siteUrl)}/sitemaps`;
            const url = sitemapIndex === undefined ? base : `${base}?sitemapIndex=${encodeURIComponent(sitemapIndex)}`;
            const data = await call(request, clientEmail, "GET", url);
            return parseSitemaps(data);
        },
    };
}
export async function googleSearchConsoleClient(keyFile, clientEmail) {
    const auth = new GoogleAuth({ keyFile, scopes: [SEARCH_CONSOLE_SCOPE] });
    const client = await auth.getClient();
    return createSearchConsoleClient(async (url, init) => {
        const response = await client.request({ url, method: init.method, data: init.body });
        return { status: response.status, data: response.data };
    }, clientEmail);
}
async function call(request, clientEmail, method, url, body) {
    try {
        const response = await request(url, { method, body });
        if (response.status < 200 || response.status >= 300) {
            throw new SearchConsoleError(messageForStatus(response.status, clientEmail));
        }
        return response.data;
    }
    catch (error) {
        if (error instanceof SearchConsoleError)
            throw error;
        const status = statusOf(error);
        if (status !== undefined)
            throw new SearchConsoleError(messageForStatus(status, clientEmail));
        throw new SearchConsoleError(publicError(error));
    }
}
function parseSites(data) {
    const entries = arrayField(data, "siteEntry");
    return entries.flatMap((entry) => {
        if (!isRecord(entry) || typeof entry.siteUrl !== "string")
            return [];
        const permissionLevel = typeof entry.permissionLevel === "string" ? entry.permissionLevel : "unknown";
        return [{ siteUrl: entry.siteUrl, permissionLevel }];
    });
}
function parseAnalytics(data) {
    const rows = arrayField(data, "rows").flatMap((entry) => {
        if (!isRecord(entry))
            return [];
        const keys = Array.isArray(entry.keys) ? entry.keys.filter((key) => typeof key === "string") : [];
        return [
            {
                keys,
                clicks: finite(entry.clicks),
                impressions: finite(entry.impressions),
                ctr: finite(entry.ctr),
                position: finite(entry.position),
            },
        ];
    });
    const responseAggregationType = isRecord(data) && typeof data.responseAggregationType === "string" ? data.responseAggregationType : undefined;
    return responseAggregationType === undefined ? { rows } : { responseAggregationType, rows };
}
function parseSitemaps(data) {
    return arrayField(data, "sitemap").flatMap((entry) => {
        if (!isRecord(entry) || typeof entry.path !== "string")
            return [];
        return [
            {
                path: entry.path,
                ...optionalString(entry, "lastSubmitted"),
                ...optionalString(entry, "lastDownloaded"),
                ...optionalBoolean(entry, "isPending"),
                ...optionalBoolean(entry, "isSitemapsIndex"),
                ...optionalNumber(entry, "warnings"),
                ...optionalNumber(entry, "errors"),
            },
        ];
    });
}
function arrayField(data, field) {
    if (!isRecord(data) || data[field] === undefined)
        return [];
    return Array.isArray(data[field]) ? data[field] : [];
}
function optionalString(record, field) {
    return typeof record[field] === "string" ? { [field]: record[field] } : {};
}
function optionalBoolean(record, field) {
    return typeof record[field] === "boolean" ? { [field]: record[field] } : {};
}
function optionalNumber(record, field) {
    return typeof record[field] === "number" && Number.isFinite(record[field]) ? { [field]: record[field] } : {};
}
function finite(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
function statusOf(error) {
    if (!isRecord(error) || !isRecord(error.response))
        return undefined;
    return typeof error.response.status === "number" ? error.response.status : undefined;
}
function isRecord(value) {
    return typeof value === "object" && value !== null;
}
