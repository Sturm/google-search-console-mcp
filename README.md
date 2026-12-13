# Google Search Console MCP

A small read-only [MCP](https://modelcontextprotocol.io) server for the [Google Search Console API](https://developers.google.com/webmaster-tools/v1/api_reference_index). It runs on your computer over stdio. It does not send your data or your key anywhere except to Google.

The server uses the scope `https://www.googleapis.com/auth/webmasters.readonly`.

## Tools

- `list_properties` lists the properties the service account can read.
- `query_search_analytics` returns clicks, impressions, click-through rate, and average position. You choose the property, the date range, and optional dimensions (`query`, `page`, `country`, `device`, `date`, `hour`, `searchAppearance`). The default row limit is 25. The maximum this server asks for is 1000, below the API maximum of 25000.
- `list_sitemaps` lists sitemaps for one property, including error and warning counts.

Search Console performance data is usually a few days behind.

This server does not submit or delete sitemaps, and it does not inspect URLs. URL inspection needs the broader `https://www.googleapis.com/auth/webmasters` scope.

## Set up access

1. In [Google Cloud](https://console.cloud.google.com/), create or choose a project and enable the [Google Search Console API](https://console.cloud.google.com/apis/library/searchconsole.googleapis.com).
2. Create a service account and download its JSON key. The file has `"type": "service_account"`, a `client_email`, and a `private_key`.
3. In Search Console, open the property, then **Settings**, then **Users and permissions**, and add the `client_email` as a user. Google documents that step in [Add or remove owners and users](https://support.google.com/webmasters/answer/7687615).
4. Point the server at the key file with an absolute path:

```sh
GSC_SERVICE_ACCOUNT_FILE=/absolute/path/to/service-account.json npx -y github:Sturm/google-search-console-mcp#v0.1.1
```

The property string must match Search Console. A URL-prefix property looks like `https://example.com/`. A domain property looks like `sc-domain:example.com`.

Authorization for the API is documented in [Authorize requests](https://developers.google.com/webmaster-tools/v1/how-tos/authorizing). The read-only scope is `https://www.googleapis.com/auth/webmasters.readonly`.

## If it fails

- `GSC_SERVICE_ACCOUNT_FILE is not set` or `must be an absolute path`: the path field is empty or relative.
- `Cannot read the service account file`: the path does not point at a readable file.
- `type "service_account"`: the file is a different kind of Google credential, such as an OAuth client secret.
- HTTP 403: the service account email is not a user on that property, or the Search Console API is not enabled in that Cloud project.
- HTTP 404: the site URL does not match a property. Include the trailing slash, or use the `sc-domain:` prefix.

The server prints these messages to stderr. It does not print the private key.

## Privacy

The process reads the JSON key only to sign requests to `https://www.googleapis.com`. It has no telemetry. See [PRIVACY.md](PRIVACY.md) and [TERMS.md](TERMS.md).
