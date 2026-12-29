import "server-only";

import { randomUUID } from "node:crypto";

interface TurnstileResponse {
  success: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
}

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const EXPECTED_ACTION = "media_submission_upload";

/**
 * Verifica un token de Turnstile directamente desde el servidor.
 */
export async function verifyTurnstileToken(token: string): Promise<boolean> {
  if (
    typeof token !== "string" ||
    token.trim().length === 0 ||
    token.length > 2048
  ) {
    return false;
  }

  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();

  if (!secret) {
    throw new Error("TURNSTILE_SECRET_KEY no está configurada.");
  }

  let response: Response;

  try {
    response = await fetch(VERIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        secret,
        response: token,
        idempotency_key: randomUUID(),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error("No se pudo contactar con Cloudflare Turnstile.");
  }

  if (!response.ok) {
    throw new Error(`Turnstile respondió con HTTP ${response.status}.`);
  }

  const result = (await response.json()) as TurnstileResponse;

  if (result.success !== true) {
    return false;
  }

  // En producción exigimos que el token corresponda a la acción del formulario.
  // Las claves de prueba de Cloudflare no devuelven este campo.
  if (
    process.env.NODE_ENV === "production" &&
    result.action !== EXPECTED_ACTION
  ) {
    return false;
  }

  // Si configuramos un hostname esperado, también verificamos su coincidencia.
  const expectedHostname = process.env.TURNSTILE_EXPECTED_HOSTNAME?.trim();

  if (expectedHostname && result.hostname !== expectedHostname) {
    return false;
  }

  return true;
}
