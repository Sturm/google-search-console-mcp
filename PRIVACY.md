# Privacy

`google-search-console-mcp` version 0.1.0 runs on the computer where you start it. It is a local stdio program.

What it reads:

- The path in `GSC_SERVICE_ACCOUNT_FILE`. That file is a Google service account key. The process reads it to sign requests. It does not print the private key.
- The arguments an MCP client sends to `list_properties`, `query_search_analytics`, and `list_sitemaps`.

What it sends:

- Signed HTTPS requests to `https://www.googleapis.com/webmasters/v3` for the Search Console API, with the scope `https://www.googleapis.com/auth/webmasters.readonly`.
- Tool results back to the MCP client on the same computer, over stdio.

What it does not do:

- It does not send the key, the queries, or the Search Console responses to the author of this package.
- It has no analytics, crash reporting, or other telemetry.
- It does not write Search Console data to disk.

Google receives the API requests and applies its own privacy policy: <https://policies.google.com/privacy>.

Checked on 2026-12-13.
