import { readFileSync } from "node:fs";
import { isAbsolute } from "node:path";

export class ServiceAccountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServiceAccountError";
  }
}

export interface ServiceAccountFile {
  path: string;
  clientEmail: string;
}

export function readServiceAccountFile(filePath: string | undefined): ServiceAccountFile {
  if (filePath === undefined || filePath.trim() === "") {
    throw new ServiceAccountError(
      "GSC_SERVICE_ACCOUNT_FILE is not set. Set it to the absolute path of a Google service account JSON file.",
    );
  }
  if (!isAbsolute(filePath)) {
    throw new ServiceAccountError("GSC_SERVICE_ACCOUNT_FILE must be an absolute path.");
  }
  let text: string;
  try {
    text = readFileSync(filePath, "utf8");
  } catch {
    throw new ServiceAccountError(`Cannot read the service account file at ${filePath}.`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ServiceAccountError("The service account file is not valid JSON.");
  }
  if (!isRecord(parsed) || parsed.type !== "service_account") {
    throw new ServiceAccountError('The file must be a Google service account key with type "service_account".');
  }
  const email = parsed.client_email;
  const privateKey = parsed.private_key;
  if (typeof email !== "string" || !email.includes("@") || email.length > 320) {
    throw new ServiceAccountError("The service account file needs a client_email.");
  }
  if (typeof privateKey !== "string" || !privateKey.includes("PRIVATE KEY")) {
    throw new ServiceAccountError("The service account file needs a private_key.");
  }
  return { path: filePath, clientEmail: email };
}

export function publicError(error: unknown): string {
  const raw = error instanceof Error ? error.message : "The request failed.";
  if (/private[_ ]key|BEGIN [A-Z ]*PRIVATE KEY/iu.test(raw)) {
    return "The service account file could not be used to sign a request. Check that it is a valid service account JSON key.";
  }
  return raw.slice(0, 300);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
