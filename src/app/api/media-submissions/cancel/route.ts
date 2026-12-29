import { NextResponse } from "next/server";
import { z } from "zod";

import { verifySubmissionUploadToken } from "@/lib/security/submission-token";

import {
  claimR2SubmissionCancellation,
  deleteR2Object,
} from "@/lib/storage/r2";

import { checkRateLimit, getRateLimitHeaders } from "@/lib/security/rate-limit";

// -----------------------------------------------------------------------------
// Esquema
// -----------------------------------------------------------------------------

const cancelRequestSchema = z
  .object({
    submissionId: z.string().uuid(),
    uploadToken: z.string().min(1).max(16_384),
  })
  .strict();

// -----------------------------------------------------------------------------
// Respuesta
// -----------------------------------------------------------------------------

function jsonResponse(data: Record<string, unknown>, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

// -----------------------------------------------------------------------------
// POST /api/media-submissions/cancel
// -----------------------------------------------------------------------------

export async function POST(request: Request) {
  // Mantener el endpoint bloqueado en producción hasta implementar
  // protección antispam y límites de solicitudes.
  if (process.env.NODE_ENV === "production") {
    return jsonResponse(
      {
        error: "La recepción de contribuciones todavía no está habilitada.",
      },
      503,
    );
  }

  // ---------------------------------------------------------------------------
  // Rate limiting
  // ---------------------------------------------------------------------------

  try {
    const decision = await checkRateLimit(request, "cancel");

    if (!decision.allowed) {
      return NextResponse.json(
        {
          error:
            "Alcanzaste el límite de solicitudes para este servicio. Esperá antes de volver a intentarlo.",
          retryAfter: decision.retryAfterSeconds,
        },
        {
          status: 429,
          headers: getRateLimitHeaders(decision),
        },
      );
    }
  } catch (error) {
    console.error("[media-submissions/upload-url] Rate limit:", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return jsonResponse(
      {
        error:
          "El servicio de protección no está disponible. Intentá nuevamente más tarde.",
      },
      503,
    );
  }

  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonResponse(
      {
        error: "La solicitud debe utilizar application/json.",
      },
      415,
    );
  }

  let rawBody: string;

  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse(
      {
        error: "No se pudo leer la solicitud.",
      },
      400,
    );
  }

  if (Buffer.byteLength(rawBody, "utf8") > 20_000) {
    return jsonResponse(
      {
        error: "La solicitud supera el tamaño permitido.",
      },
      413,
    );
  }

  let body: unknown;

  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse(
      {
        error: "El contenido JSON no es válido.",
      },
      400,
    );
  }

  const validation = cancelRequestSchema.safeParse(body);

  if (!validation.success) {
    return jsonResponse(
      {
        error: "Los datos de cancelación no son válidos.",
      },
      400,
    );
  }

  const { submissionId, uploadToken } = validation.data;

  // Verificar que la autorización haya sido generada por nuestro servidor.
  const manifest = verifySubmissionUploadToken(uploadToken);

  if (!manifest || manifest.submissionId !== submissionId) {
    return jsonResponse(
      {
        error: "La autorización de cancelación no es válida o ha expirado.",
      },
      401,
    );
  }

  // Reclamar la cancelación antes de eliminar archivos.
  let cancellationStatus: "cancelled" | "already-cancelled" | "already-claimed";

  try {
    cancellationStatus = await claimR2SubmissionCancellation(submissionId);
  } catch (error) {
    console.error("[media-submissions/cancel]", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return jsonResponse(
      {
        error: "No se pudo registrar la cancelación.",
      },
      503,
    );
  }

  if (cancellationStatus === "already-claimed") {
    return jsonResponse(
      {
        error:
          "Esta contribución ya fue recibida o está siendo procesada. No se eliminaron sus archivos.",
      },
      409,
    );
  }

  // Eliminar todos los archivos autorizados por el token.
  const results = await Promise.allSettled(
    manifest.files.map((file) => deleteR2Object(file.key)),
  );

  const deletedFiles = results.filter(
    (result) => result.status === "fulfilled",
  ).length;

  const failedFiles = results.length - deletedFiles;

  if (failedFiles > 0) {
    console.error("[media-submissions/cancel]", {
      submissionId,
      deletedFiles,
      failedFiles,
    });

    return jsonResponse(
      {
        success: false,
        submissionId,
        deletedFiles,
        failedFiles,
        error:
          "La cancelación fue registrada, pero no se pudieron eliminar todos los archivos. Podés repetir la operación.",
      },
      503,
    );
  }

  return jsonResponse({
    success: true,
    submissionId,
    deletedFiles,
    message: "La contribución fue cancelada y sus archivos eliminados.",
  });
}
