import "server-only";

import { createHmac } from "node:crypto";

import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

import { resolveClientIp } from "@/lib/security/client-ip";

// -----------------------------------------------------------------------------
// Tipos
// -----------------------------------------------------------------------------

type RateLimitDuration = Parameters<typeof Ratelimit.slidingWindow>[1];

export type RateLimitScope = "upload-url" | "submission" | "cancel";

export interface RateLimitDecision {
  allowed: boolean;
  bypassed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

// -----------------------------------------------------------------------------
// Instancias reutilizables
// -----------------------------------------------------------------------------

let redisClient: Redis | null = null;

const rateLimiters = new Map<RateLimitScope, Ratelimit>();

// -----------------------------------------------------------------------------
// Configuración
// -----------------------------------------------------------------------------

function getMaxRequests(): number {
  const rawValue = process.env.RATE_LIMIT_MAX_REQUESTS ?? "10";
  const value = Number(rawValue);

  if (!Number.isSafeInteger(value) || value < 1 || value > 10_000) {
    throw new Error(
      "RATE_LIMIT_MAX_REQUESTS debe ser un entero entre 1 y 10000.",
    );
  }

  return value;
}

function getWindow(): RateLimitDuration {
  const value = process.env.RATE_LIMIT_WINDOW?.trim() || "5 m";

  if (!/^[1-9]\d*\s*(ms|s|m|h|d)$/i.test(value)) {
    throw new Error(
      "RATE_LIMIT_WINDOW debe tener un formato válido, por ejemplo '5 m', '30 s' o '1 h'.",
    );
  }

  return value as RateLimitDuration;
}

// -----------------------------------------------------------------------------
// Redis
// -----------------------------------------------------------------------------

function getRedisClient(): Redis {
  if (redisClient) return redisClient;

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    throw new Error(
      "Faltan UPSTASH_REDIS_REST_URL o UPSTASH_REDIS_REST_TOKEN.",
    );
  }

  redisClient = new Redis({
    url,
    token,
  });

  return redisClient;
}

// -----------------------------------------------------------------------------
// Identificador privado
// -----------------------------------------------------------------------------

/**
 * Genera una identificación irreversible para usar como clave de rate limit.
 *
 * No guardamos las direcciones IP directamente en Redis.
 */
function hashIdentifier(scope: RateLimitScope, ip: string): string {
  const secret = process.env.SUBMISSION_SIGNING_SECRET?.trim();

  if (!secret || secret.length < 32) {
    throw new Error(
      "SUBMISSION_SIGNING_SECRET no está configurada correctamente.",
    );
  }

  return createHmac("sha256", secret)
    .update(`media-submission-rate-limit:${scope}:${ip}`)
    .digest("hex");
}

// -----------------------------------------------------------------------------
// Limitadores
// -----------------------------------------------------------------------------

function getRateLimiter(scope: RateLimitScope): Ratelimit {
  const existing = rateLimiters.get(scope);

  if (existing) return existing;

  const limiter = new Ratelimit({
    redis: getRedisClient(),

    limiter: Ratelimit.slidingWindow(getMaxRequests(), getWindow()),

    prefix: `museo-tito-pomponi:media-submissions:${scope}`,

    // No necesitamos almacenar estadísticas de cada solicitud en Upstash.
    analytics: false,

    // Si Redis tarda más de 3 segundos, no permitimos la solicitud.
    // Upstash puede informar un timeout como una respuesta exitosa:
    // lo trataremos explícitamente como indisponibilidad más abajo.
    timeout: 3000,

    enableTelemetry: false,
  });

  rateLimiters.set(scope, limiter);

  return limiter;
}

// -----------------------------------------------------------------------------
// Verificación
// -----------------------------------------------------------------------------

/**
 * Comprueba el límite de solicitudes para una IP y un endpoint específicos.
 *
 * Ante errores de Redis o IP, lanza una excepción. El endpoint debe responder
 * con HTTP 503 en lugar de aceptar solicitudes sin protección.
 */
export async function checkRateLimit(
  request: Request,
  scope: RateLimitScope,
): Promise<RateLimitDecision> {
  const maxRequests = getMaxRequests();

  const client = resolveClientIp(request);

  // Exclusión únicamente para localhost durante el desarrollo.
  if (client.bypassed) {
    return {
      allowed: true,
      bypassed: true,
      limit: maxRequests,
      remaining: maxRequests,
      resetAt: Date.now(),
      retryAfterSeconds: 0,
    };
  }

  const identifier = hashIdentifier(scope, client.ip);
  const limiter = getRateLimiter(scope);

  const result = await limiter.limit(identifier);

  // Upstash puede permitir una solicitud cuando alcanza el timeout.
  // En nuestro caso preferimos fallar de forma cerrada.
  if (result.reason === "timeout") {
    throw new Error("Upstash no respondió dentro del tiempo permitido.");
  }

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((result.reset - Date.now()) / 1000),
  );

  return {
    allowed: result.success,
    bypassed: false,
    limit: result.limit,
    remaining: result.remaining,
    resetAt: result.reset,
    retryAfterSeconds,
  };
}

// -----------------------------------------------------------------------------
// Encabezados HTTP
// -----------------------------------------------------------------------------

/**
 * Genera los encabezados informativos del rate limiter.
 */
export function getRateLimitHeaders(
  decision: RateLimitDecision,
): Record<string, string> {
  return {
    "Cache-Control": "no-store",
    "RateLimit-Limit": String(decision.limit),
    "RateLimit-Remaining": String(Math.max(0, decision.remaining)),
    "RateLimit-Reset": String(decision.retryAfterSeconds),
    "Retry-After": String(decision.retryAfterSeconds),
  };
}
