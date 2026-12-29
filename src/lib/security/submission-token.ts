import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import {
  MAX_FILES,
  MAX_FILE_SIZE,
  MAX_TOTAL_FILE_SIZE,
} from "@/lib/validations/media-submission";

// -----------------------------------------------------------------------------
// Configuración
// -----------------------------------------------------------------------------

export const SUBMISSION_TOKEN_TTL_SECONDS = 30 * 60; // 30 minutos

// -----------------------------------------------------------------------------
// Tipos
// -----------------------------------------------------------------------------

export interface SubmissionUploadFile {
  key: string;
  originalName: string;
  size: number;
  contentType: string;
}

export interface SubmissionUploadManifest {
  version: 1;
  submissionId: string;
  files: SubmissionUploadFile[];
  issuedAt: number;
  expiresAt: number;
}

interface CreateTokenResult {
  token: string;
  expiresAt: number;
}

// -----------------------------------------------------------------------------
// Clave privada
// -----------------------------------------------------------------------------

function getSigningSecret(): string {
  const secret = process.env.SUBMISSION_SIGNING_SECRET?.trim();

  if (!secret || secret.length < 32) {
    throw new Error(
      "SUBMISSION_SIGNING_SECRET no está configurada correctamente.",
    );
  }

  return secret;
}

// -----------------------------------------------------------------------------
// Validación del manifiesto
// -----------------------------------------------------------------------------

function isValidManifest(value: unknown): value is SubmissionUploadManifest {
  if (!value || typeof value !== "object") return false;

  const manifest = value as Partial<SubmissionUploadManifest>;

  if (
    manifest.version !== 1 ||
    typeof manifest.submissionId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(manifest.submissionId) ||
    !Array.isArray(manifest.files) ||
    manifest.files.length > MAX_FILES ||
    !Number.isInteger(manifest.issuedAt) ||
    !Number.isInteger(manifest.expiresAt)
  ) {
    return false;
  }

  const now = Math.floor(Date.now() / 1000);

  if (
    manifest.issuedAt! > now + 60 ||
    manifest.expiresAt! <= now ||
    manifest.expiresAt! <= manifest.issuedAt! ||
    manifest.expiresAt! - manifest.issuedAt! > SUBMISSION_TOKEN_TTL_SECONDS
  ) {
    return false;
  }

  let totalSize = 0;

  const expectedPrefix = `contributions/${manifest.submissionId}/`;
  const seenKeys = new Set<string>();

  for (const file of manifest.files) {
    if (
      !file ||
      typeof file.key !== "string" ||
      typeof file.originalName !== "string" ||
      typeof file.size !== "number" ||
      typeof file.contentType !== "string"
    ) {
      return false;
    }

    const segments = file.key.split("/");

    if (
      !file.key.startsWith(expectedPrefix) ||
      file.key.includes("\\") ||
      segments.some(
        (segment) => !segment || segment === "." || segment === "..",
      ) ||
      seenKeys.has(file.key)
    ) {
      return false;
    }

    if (
      !file.originalName.trim() ||
      file.originalName.length > 255 ||
      !Number.isInteger(file.size) ||
      file.size <= 0 ||
      file.size > MAX_FILE_SIZE ||
      !file.contentType.trim()
    ) {
      return false;
    }

    seenKeys.add(file.key);
    totalSize += file.size;
  }

  return totalSize <= MAX_TOTAL_FILE_SIZE;
}

// -----------------------------------------------------------------------------
// Firma HMAC
// -----------------------------------------------------------------------------

function signPayload(payload: string): Buffer {
  return createHmac("sha256", getSigningSecret()).update(payload).digest();
}

// -----------------------------------------------------------------------------
// Creación
// -----------------------------------------------------------------------------

export function createSubmissionUploadToken(input: {
  submissionId: string;
  files: SubmissionUploadFile[];
}): CreateTokenResult {
  const issuedAt = Math.floor(Date.now() / 1000);

  const manifest: SubmissionUploadManifest = {
    version: 1,
    submissionId: input.submissionId,
    files: input.files,
    issuedAt,
    expiresAt: issuedAt + SUBMISSION_TOKEN_TTL_SECONDS,
  };

  if (!isValidManifest(manifest)) {
    throw new Error("No se pudo crear un manifiesto de archivos válido.");
  }

  const payload = Buffer.from(JSON.stringify(manifest)).toString("base64url");
  const signature = signPayload(payload).toString("base64url");

  return {
    token: `${payload}.${signature}`,
    expiresAt: manifest.expiresAt,
  };
}

// -----------------------------------------------------------------------------
// Verificación
// -----------------------------------------------------------------------------

export function verifySubmissionUploadToken(
  token: string,
): SubmissionUploadManifest | null {
  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 16_384
  ) {
    return null;
  }

  const parts = token.split(".");

  if (parts.length !== 2) return null;

  const [payload, encodedSignature] = parts;

  try {
    const providedSignature = Buffer.from(encodedSignature, "base64url");

    const expectedSignature = signPayload(payload);

    if (
      providedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(providedSignature, expectedSignature)
    ) {
      return null;
    }

    const parsed: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );

    if (!isValidManifest(parsed)) return null;

    return parsed;
  } catch {
    return null;
  }
}
