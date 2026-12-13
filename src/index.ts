import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { publicError, readServiceAccountFile } from "./auth.js";
import { googleSearchConsoleClient } from "./client.js";
import { createServer } from "./server.js";

async function main(): Promise<void> {
  const account = readServiceAccountFile(process.env.GSC_SERVICE_ACCOUNT_FILE);
  const client = await googleSearchConsoleClient(account.path, account.clientEmail);
  const server = createServer(client);
  await server.connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  process.stderr.write(`${publicError(error)}\n`);
  process.exit(1);
});
