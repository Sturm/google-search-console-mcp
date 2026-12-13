const DIMENSIONS = ["query", "page", "country", "device", "date", "hour", "searchAppearance"];
const SEARCH_TYPES = ["web", "image", "video", "news", "discover", "googleNews"];
const OPERATORS = ["equals", "notEquals", "contains", "notContains", "includingRegex", "excludingRegex"];
export class QueryError extends Error {
    constructor(message) {
        super(message);
        this.name = "QueryError";
    }
}
export const DEFAULT_ROW_LIMIT = 25;
export const MAX_ROW_LIMIT = 1000;
const MAX_START_ROW = 1_000_000;
const MAX_FILTERS = 8;
const MAX_EXPRESSION = 400;
export function parseAnalyticsQuery(input) {
    const record = recordOf(input, "query");
    const siteUrl = siteUrlOf(record.siteUrl);
    const startDate = dateOf(record.startDate, "startDate");
    const endDate = dateOf(record.endDate, "endDate");
    if (startDate > endDate)
        throw new QueryError("startDate must be on or before endDate.");
    return {
        siteUrl,
        startDate,
        endDate,
        dimensions: dimensionsOf(record.dimensions),
        rowLimit: boundedInteger(record.rowLimit, "rowLimit", 1, MAX_ROW_LIMIT, DEFAULT_ROW_LIMIT),
        startRow: boundedInteger(record.startRow, "startRow", 0, MAX_START_ROW, 0),
        type: choiceOf(record.type, "type", SEARCH_TYPES, "web"),
        filters: filtersOf(record.filters),
    };
}
export function toApiBody(query) {
    const body = {
        startDate: query.startDate,
        endDate: query.endDate,
        rowLimit: query.rowLimit,
        startRow: query.startRow,
        type: query.type,
    };
    if (query.dimensions.length > 0)
        body.dimensions = query.dimensions;
    if (query.filters.length > 0) {
        body.dimensionFilterGroups = [
            {
                groupType: "and",
                filters: query.filters.map((filter) => ({
                    dimension: filter.dimension,
                    operator: filter.operator,
                    expression: filter.expression,
                })),
            },
        ];
    }
    return body;
}
export function siteUrlOf(value) {
    if (typeof value !== "string" || value.trim() === "" || value.length > 2048 || /[\r\n]/.test(value)) {
        throw new QueryError("siteUrl must be the Search Console property, such as https://example.com/ or sc-domain:example.com.");
    }
    if (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("sc-domain:"))
        return value;
    throw new QueryError("siteUrl must start with https://, http://, or sc-domain:.");
}
function dimensionsOf(value) {
    if (value === undefined)
        return [];
    if (!Array.isArray(value))
        throw new QueryError("dimensions must be a list.");
    const seen = new Set();
    return value.map((item) => {
        const dimension = choiceOf(item, "dimension", DIMENSIONS);
        if (seen.has(dimension))
            throw new QueryError(`dimensions lists ${dimension} more than once.`);
        seen.add(dimension);
        return dimension;
    });
}
function filtersOf(value) {
    if (value === undefined)
        return [];
    if (!Array.isArray(value) || value.length > MAX_FILTERS) {
        throw new QueryError(`filters must be a list of at most ${MAX_FILTERS} items.`);
    }
    return value.map((item) => {
        const record = recordOf(item, "filter");
        const expression = record.expression;
        if (typeof expression !== "string" || expression.trim() === "" || expression.length > MAX_EXPRESSION) {
            throw new QueryError(`Each filter expression must be 1 to ${MAX_EXPRESSION} characters.`);
        }
        return {
            dimension: choiceOf(record.dimension, "filter dimension", DIMENSIONS),
            operator: choiceOf(record.operator, "filter operator", OPERATORS),
            expression,
        };
    });
}
function dateOf(value, field) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new QueryError(`${field} must be a date in YYYY-MM-DD form.`);
    }
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
        throw new QueryError(`${field} is not a real calendar date.`);
    }
    return value;
}
function boundedInteger(value, field, minimum, maximum, fallback) {
    if (value === undefined)
        return fallback;
    if (typeof value !== "number" || !Number.isInteger(value) || value < minimum || value > maximum) {
        throw new QueryError(`${field} must be an integer from ${minimum} to ${maximum}.`);
    }
    return value;
}
function choiceOf(value, field, allowed, fallback) {
    if (value === undefined && fallback !== undefined)
        return fallback;
    if (typeof value === "string" && allowed.includes(value))
        return value;
    throw new QueryError(`${field} must be one of: ${allowed.join(", ")}.`);
}
function recordOf(value, field) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new QueryError(`${field} must be an object.`);
    }
    return value;
}
