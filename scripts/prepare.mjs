import { access } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));

try {
  await access(join(root, "node_modules", "typescript", "package.json"));
} catch {
  process.exit(0);
}

const result = spawnSync(process.execPath, [join(root, "node_modules", "typescript", "bin", "tsc"), "-p", "tsconfig.json"], {
  cwd: root,
  stdio: "inherit",
});
if (result.status !== 0) process.exit(result.status ?? 1);
const shebang = spawnSync(process.execPath, [join(root, "scripts", "shebang.mjs")], { cwd: root, stdio: "inherit" });
process.exit(shebang.status ?? 1);
