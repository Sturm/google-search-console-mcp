import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { publicError, readServiceAccountFile, ServiceAccountError } from "../src/auth.ts";

const sentinel = "SENTINEL-KEY-MATERIAL PRIVATE KEY";

async function writeKey(contents: unknown): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "gsc-auth-"));
  const path = join(directory, "key.json");
  await writeFile(path, JSON.stringify(contents));
  return path;
}

test("rejects a missing path without reading a key", () => {
  assert.throws(() => readServiceAccountFile(undefined), /GSC_SERVICE_ACCOUNT_FILE is not set/);
  assert.throws(() => readServiceAccountFile("relative/key.json"), /absolute path/);
});

test("rejects a file that is not a service account and hides the key", async () => {
  const path = await writeKey({ type: "authorized_user", private_key: sentinel, client_email: "a@example.com" });
  assert.throws(() => readServiceAccountFile(path), (error: unknown) => {
    assert.ok(error instanceof ServiceAccountError);
    assert.match(error.message, /service_account/);
    assert.equal(error.message.includes(sentinel), false);
    return true;
  });
});

test("rejects a service account file that omits client_email or private_key", async () => {
  const missingEmail = await writeKey({ type: "service_account", private_key: sentinel });
  assert.throws(() => readServiceAccountFile(missingEmail), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /client_email/);
    assert.equal(error.message.includes("SENTINEL"), false);
    return true;
  });
  const missingKey = await writeKey({ type: "service_account", client_email: "bot@example.iam.gserviceaccount.com" });
  assert.throws(() => readServiceAccountFile(missingKey), /private_key/);
});

test("reads the client email from a valid service account file", async () => {
  const path = await writeKey({
    type: "service_account",
    client_email: "bot@example.iam.gserviceaccount.com",
    private_key: sentinel,
  });
  const account = readServiceAccountFile(path);
  assert.equal(account.clientEmail, "bot@example.iam.gserviceaccount.com");
  assert.equal(account.path, path);
});

test("replaces an error that contains key material", () => {
  const message = publicError(new Error(`could not parse ${sentinel}`));
  assert.equal(message.includes("SENTINEL"), false);
  assert.match(message, /service account file/);
});
