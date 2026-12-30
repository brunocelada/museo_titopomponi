import { NextResponse } from "next/server";
import { z } from "zod";

import { mediaSubmissionSchema } from "@/lib/validations/media-submission";

import { verifySubmissionUploadToken } from "@/lib/security/submission-token";

import {
  claimR2Submission,
  createR2DownloadUrl,
  deleteR2Object,
  getR2ObjectContent,
  getR2ObjectMetadata,
  markR2SubmissionReceived,
  markR2SubmissionAntivirusResult,
  releaseR2SubmissionClaim,
  type R2ContributorNotification,
  type R2InfectedFile,
} from "@/lib/storage/r2";

import { verifyUploadedFileContent } from "@/lib/storage/verify-upload";

import {
  sendMediaSubmissionConfirmation,
  sendMediaSubmissionNotification,
} from "@/lib/email/send-media-submission";

import { checkRateLimit, getRateLimitHeaders } from "@/lib/security/rate-limit";
import { scanBufferWithClamAV } from "@/lib/security/clamav";

// -----------------------------------------------------------------------------
// Configuración
// -----------------------------------------------------------------------------

const MAX_REQUEST_SIZE = 64 * 1024;

const finalSubmissionRequestSchema = z
  .object({
    submissionId: z.string().uuid(),
    uploadToken: z.string().min(1).max(16_384),
    form: z.unknown(),
  })
  .strict();

// -----------------------------------------------------------------------------
// Errores específicos
// -----------------------------------------------------------------------------

class InvalidUploadedFileError extends Error {}

/**
 * Comprueba si R2 informó que el objeto no existe.
 */
function isR2NotFound(error: unknown): boolean {
  const value = error as {
    name?: string;
    $metadata?: {
      httpStatusCode?: number;
    };
  };

  return (
    value.$metadata?.httpStatusCode === 404 ||
    value.name === "NotFound" ||
    value.name === "NoSuchKey"
  );
}

/**
 * Elimina los archivos asociados a una contribución inválida.
 */
async function cleanupUploadedFiles(files: { key: string }[]): Promise<void> {
  await Promise.allSettled(files.map((file) => deleteR2Object(file.key)));
}

// -----------------------------------------------------------------------------
// Respuestas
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
// POST /api/media-submissions
// -----------------------------------------------------------------------------

export async function POST(request: Request) {
  // No habilitar la recepción pública hasta incorporar Turnstile
  // y protección contra solicitudes automatizadas.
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
    const decision = await checkRateLimit(request, "submission");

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

  // Comprobar configuración del servicio de correo.
  if (
    !process.env.RESEND_API_KEY?.trim() ||
    !process.env.EMAIL_FROM?.trim() ||
    !process.env.MEDIA_SUBMISSIONS_TO?.trim()
  ) {
    return jsonResponse(
      {
        error: "El servicio de correo todavía no está configurado.",
      },
      503,
    );
  }

  // Comprobar el tipo de contenido.
  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonResponse(
      {
        error: "La solicitud debe utilizar application/json.",
      },
      415,
    );
  }

  // Leer el cuerpo con un límite de tamaño.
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

  if (Buffer.byteLength(rawBody, "utf8") > MAX_REQUEST_SIZE) {
    return jsonResponse(
      {
        error: "La solicitud supera el tamaño permitido.",
      },
      413,
    );
  }

  // Interpretar JSON.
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

  // Validar estructura general.
  const requestValidation = finalSubmissionRequestSchema.safeParse(body);

  if (!requestValidation.success) {
    return jsonResponse(
      {
        error: "Los datos de recepción no son válidos.",
        details: requestValidation.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      400,
    );
  }

  const { submissionId, uploadToken, form } = requestValidation.data;

  // ---------------------------------------------------------------------------
  // Validar datos del formulario
  // ---------------------------------------------------------------------------

  if (!form || typeof form !== "object" || Array.isArray(form)) {
    return jsonResponse(
      {
        error: "La información del formulario no es válida.",
      },
      400,
    );
  }

  // Los archivos se verifican por separado mediante el token firmado.
  // Nunca aceptamos objetos File enviados en el JSON.
  const formValidation = mediaSubmissionSchema.safeParse({
    ...(form as Record<string, unknown>),
    files: [],
  });

  if (!formValidation.success) {
    return jsonResponse(
      {
        error: "Hay datos del formulario que necesitan corregirse.",
        details: formValidation.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      400,
    );
  }

  // ---------------------------------------------------------------------------
  // Verificar autorización firmada
  // ---------------------------------------------------------------------------

  const manifest = verifySubmissionUploadToken(uploadToken);

  if (!manifest || manifest.submissionId !== submissionId) {
    return jsonResponse(
      {
        error:
          "La autorización de carga no es válida o ha expirado. Volvé a seleccionar los archivos.",
      },
      401,
    );
  }

  // ---------------------------------------------------------------------------
  // Verificar archivos almacenados
  // ---------------------------------------------------------------------------

  const validatedFiles: {
    originalName: string;
    buffer: Buffer;
  }[] = [];

  try {
    for (const file of manifest.files) {
      let metadata;
      let objectContent;

      try {
        // Primera comprobación: metadatos y tamaño declarado.
        metadata = await getR2ObjectMetadata(file.key);

        if (metadata.size !== file.size) {
          throw new InvalidUploadedFileError(
            "El tamaño del archivo no coincide.",
          );
        }

        if (metadata.contentType !== file.contentType) {
          throw new InvalidUploadedFileError(
            "El tipo de contenido almacenado no coincide.",
          );
        }

        // Segunda comprobación: contenido binario real.
        objectContent = await getR2ObjectContent(file.key);
      } catch (error) {
        if (error instanceof InvalidUploadedFileError) {
          throw error;
        }

        if (isR2NotFound(error)) {
          throw new InvalidUploadedFileError(
            "Uno de los archivos no se encontró en el almacenamiento.",
          );
        }

        throw error;
      }

      if (objectContent.size !== file.size) {
        throw new InvalidUploadedFileError(
          "El tamaño real del archivo no coincide.",
        );
      }

      if (objectContent.contentType !== file.contentType) {
        throw new InvalidUploadedFileError(
          "El tipo de contenido real no coincide.",
        );
      }

      const validContent = await verifyUploadedFileContent(
        file.originalName,
        objectContent.buffer,
      );

      if (!validContent) {
        throw new InvalidUploadedFileError(
          `El contenido de "${file.originalName}" no coincide con su formato declarado.`,
        );
      }

      validatedFiles.push({
        originalName: file.originalName,
        buffer: objectContent.buffer,
      });
    }
  } catch (error) {
    if (error instanceof InvalidUploadedFileError) {
      await cleanupUploadedFiles(manifest.files);

      return jsonResponse(
        {
          error:
            "Uno o más archivos no superaron las verificaciones. Eliminamos las cargas de esta contribución. Volvé a seleccionar los archivos e intentá nuevamente.",
        },
        400,
      );
    }

    console.error("[media-submissions] Error verificando R2:", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return jsonResponse(
      {
        error: "No se pudo verificar el almacenamiento. Intentá nuevamente.",
      },
      503,
    );
  }

  // ---------------------------------------------------------------------------
  // Evitar procesar dos veces la misma contribución
  // ---------------------------------------------------------------------------

  const serverRecordedAt = new Date().toISOString();

  const submissionData = {
    ...formValidation.data,
    privacyNoticeAcceptedAt: serverRecordedAt,
  };

  const totalBytes = manifest.files.reduce(
    (total, file) => total + file.size,
    0,
  );

  let claimed: boolean;

  try {
    claimed = await claimR2Submission(submissionId, {
      filesCount: manifest.files.length,
      totalBytes,
      privacyNotice: {
        version: submissionData.privacyNoticeVersion,
        acceptedAt: serverRecordedAt,
      },
    });
  } catch {
    return jsonResponse(
      {
        error: "No se pudo registrar la recepción de esta contribución.",
      },
      503,
    );
  }

  if (!claimed) {
    return jsonResponse(
      {
        error: "Esta contribución ya fue procesada anteriormente.",
      },
      409,
    );
  }

  // ---------------------------------------------------------------------------
  // Análisis antivirus
  // ---------------------------------------------------------------------------

  const infectedFiles: R2InfectedFile[] = [];
  let filesScanned = 0;

  let antivirusStatus: "not_required" | "clean" | "infected" | "error" =
    validatedFiles.length === 0 ? "not_required" : "clean";

  if (validatedFiles.length > 0) {
    try {
      for (const file of validatedFiles) {
        const scanResult = await scanBufferWithClamAV(file.buffer);

        filesScanned += 1;

        if (scanResult.status === "infected") {
          infectedFiles.push({
            originalName: file.originalName,
            signature: scanResult.signature,
          });

          antivirusStatus = "infected";
          break;
        }
      }
    } catch (error) {
      antivirusStatus = "error";

      console.error("[media-submissions] Error de ClamAV:", {
        errorName: error instanceof Error ? error.name : "UnknownError",
        filesScanned,
      });
    }

    try {
      await markR2SubmissionAntivirusResult(submissionId, {
        status: antivirusStatus,
        scannedAt: new Date().toISOString(),
        filesScanned,
        infectedFiles,
      });
    } catch (error) {
      console.error(
        "[media-submissions] No se pudo registrar el resultado antivirus:",
        {
          errorName: error instanceof Error ? error.name : "UnknownError",
        },
      );

      return jsonResponse(
        {
          error:
            "No se pudo registrar el resultado del análisis. La contribución permanece aislada y no fue enviada.",
          preserveUploads: true,
        },
        503,
      );
    }
  }

  // No continuar cuando ClamAV no pudo completar el análisis.
  if (antivirusStatus === "error") {
    return jsonResponse(
      {
        error:
          "No pudimos completar el análisis antivirus. Los archivos permanecen en almacenamiento privado y la contribución no fue enviada.",
        preserveUploads: true,
      },
      503,
    );
  }

  // No enviar ni generar enlaces si se detectó una amenaza.
  if (antivirusStatus === "infected") {
    return jsonResponse(
      {
        error:
          "Uno de los archivos fue identificado como potencialmente malicioso. La contribución no fue enviada y los archivos quedaron aislados para revisión.",
        preserveUploads: true,
      },
      422,
    );
  }

  // ---------------------------------------------------------------------------
  // Generar enlaces privados de descarga
  // ---------------------------------------------------------------------------

  let emailFiles: {
    originalName: string;
    size: number;
    downloadUrl: string;
  }[];

  try {
    emailFiles = await Promise.all(
      manifest.files.map(async (file) => ({
        originalName: file.originalName,
        size: file.size,
        downloadUrl: await createR2DownloadUrl(file.key),
      })),
    );
  } catch {
    // No se envió ningún correo. Liberamos la reserva para que el
    // formulario pueda cancelar y limpiar las cargas temporales.
    try {
      await releaseR2SubmissionClaim(submissionId);
    } catch {
      console.error(
        "[media-submissions] No se pudo liberar la marca después del error de enlaces.",
      );
    }

    return jsonResponse(
      {
        error: "No se pudieron generar los enlaces privados de descarga.",
      },
      503,
    );
  }

  // ---------------------------------------------------------------------------
  // Enviar notificación al museo
  // ---------------------------------------------------------------------------

  let emailId: string | null;

  try {
    emailId = await sendMediaSubmissionNotification({
      submissionId,
      data: submissionData,
      files: emailFiles,
    });
  } catch (error) {
    // Si Resend rechaza el envío, se libera la marca para permitir
    // un nuevo intento con el mismo token.
    try {
      await releaseR2SubmissionClaim(submissionId);
    } catch {
      console.error(
        "[media-submissions] No se pudo liberar la marca de recepción.",
      );
    }

    console.error("[media-submissions] Error enviando notificación:", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return jsonResponse(
      {
        error:
          "Los archivos fueron verificados, pero no se pudo enviar la notificación al museo. Podés intentar nuevamente.",
      },
      502,
    );
  }

  // ---------------------------------------------------------------------------
  // Enviar comprobante al remitente
  // ---------------------------------------------------------------------------

  let confirmationEmailId: string | null = null;

  let contributorNotification: R2ContributorNotification = {
    status: "failed",
    messageId: null,
    sentAt: null,
  };

  try {
    confirmationEmailId = await sendMediaSubmissionConfirmation({
      submissionId,
      data: {
        fullName: submissionData.fullName,
        email: submissionData.email,
        title: submissionData.title,
      },
      receivedAt: serverRecordedAt,
    });

    contributorNotification = {
      status: "sent",
      messageId: confirmationEmailId,
      sentAt: new Date().toISOString(),
    };
  } catch (error) {
    // La contribución ya fue notificada al museo.
    // El fallo del comprobante no debe cancelar la recepción.
    console.error(
      "[media-submissions] Error enviando comprobante al remitente:",
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
    );
  }

  // ---------------------------------------------------------------------------
  // Finalizar el marcador de recepción
  // ---------------------------------------------------------------------------

  try {
    await markR2SubmissionReceived(
      submissionId,
      emailId,
      contributorNotification,
    );
  } catch (error) {
    console.error("[media-submissions] No se pudo actualizar el marcador:", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }

  // ---------------------------------------------------------------------------
  // Respuesta final
  // ---------------------------------------------------------------------------

  const confirmationEmailSent = contributorNotification.status === "sent";

  return jsonResponse(
    {
      success: true,
      submissionId,
      filesReceived: manifest.files.length,
      emailId,
      confirmationEmailSent,
      message: confirmationEmailSent
        ? "La contribución fue recibida correctamente. Enviamos un comprobante al correo indicado."
        : "La contribución fue recibida correctamente, pero no pudimos enviar el comprobante por correo. Conservá tu identificador de recepción.",
    },
    201,
  );
}
