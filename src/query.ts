const DIMENSIONS = ["query", "page", "country", "device", "date", "hour", "searchAppearance"] as const;
const SEARCH_TYPES = ["web", "image", "video", "news", "discover", "googleNews"] as const;
const OPERATORS = ["equals", "notEquals", "contains", "notContains", "includingRegex", "excludingRegex"] as const;

export type Dimension = (typeof DIMENSIONS)[number];
export type SearchType = (typeof SEARCH_TYPES)[number];
export type FilterOperator = (typeof OPERATORS)[number];

export class QueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QueryError";
  }
}

export interface AnalyticsFilter {
  dimension: Dimension;
  operator: FilterOperator;
  expression: string;
}

export interface AnalyticsQuery {
  siteUrl: string;
  startDate: string;
  endDate: string;
  dimensions: Dimension[];
  rowLimit: number;
  startRow: number;
  type: SearchType;
  filters: AnalyticsFilter[];
}

export const DEFAULT_ROW_LIMIT = 25;
export const MAX_ROW_LIMIT = 1000;
const MAX_START_ROW = 1_000_000;
const MAX_FILTERS = 8;
const MAX_EXPRESSION = 400;

export function parseAnalyticsQuery(input: unknown): AnalyticsQuery {
  const record = recordOf(input, "query");
  const siteUrl = siteUrlOf(record.siteUrl);
  const startDate = dateOf(record.startDate, "startDate");
  const endDate = dateOf(record.endDate, "endDate");
  if (startDate > endDate) throw new QueryError("startDate must be on or before endDate.");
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

export function toApiBody(query: AnalyticsQuery): Record<string, unknown> {
  const body: Record<string, unknown> = {
    startDate: query.startDate,
    endDate: query.endDate,
    rowLimit: query.rowLimit,
    startRow: query.startRow,
    type: query.type,
  };
  if (query.dimensions.length > 0) body.dimensions = query.dimensions;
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

export function siteUrlOf(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "" || value.length > 2048 || /[\r\n]/.test(value)) {
    throw new QueryError("siteUrl must be the Search Console property, such as https://example.com/ or sc-domain:example.com.");
  }
  if (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("sc-domain:")) return value;
  throw new QueryError("siteUrl must start with https://, http://, or sc-domain:.");
}

function dimensionsOf(value: unknown): Dimension[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new QueryError("dimensions must be a list.");
  const seen = new Set<string>();
  return value.map((item) => {
    const dimension = choiceOf(item, "dimension", DIMENSIONS);
    if (seen.has(dimension)) throw new QueryError(`dimensions lists ${dimension} more than once.`);
    seen.add(dimension);
    return dimension;
  });
}

function filtersOf(value: unknown): AnalyticsFilter[] {
  if (value === undefined) return [];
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

function dateOf(value: unknown, field: string): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new QueryError(`${field} must be a date in YYYY-MM-DD form.`);
  }
  const [year, month, day] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new QueryError(`${field} is not a real calendar date.`);
  }
  return value;
}

function boundedInteger(
  value: unknown,
  field: string,
  minimum: number,
  maximum: number,
  fallback: number,
): number {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum || value > maximum) {
    throw new QueryError(`${field} must be an integer from ${minimum} to ${maximum}.`);
  }
  return value;
}

function choiceOf<T extends string>(value: unknown, field: string, allowed: readonly T[], fallback?: T): T {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value === "string" && allowed.includes(value as T)) return value as T;
  throw new QueryError(`${field} must be one of: ${allowed.join(", ")}.`);
}

function recordOf(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new QueryError(`${field} must be an object.`);
  }
  return value as Record<string, unknown>;
}
