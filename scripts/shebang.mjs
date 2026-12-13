import { chmod, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const file = join(dirname(dirname(fileURLToPath(import.meta.url))), "dist", "index.js");
const source = await readFile(file, "utf8");
const next = source.startsWith("#!") ? source : `#!/usr/bin/env node\n${source}`;
await writeFile(file, next);
await chmod(file, 0o755);
