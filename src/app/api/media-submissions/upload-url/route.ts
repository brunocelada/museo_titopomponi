import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import mediaExtensions from "@/config/media-extensions.json";

import {
  MAX_FILES,
  MAX_FILE_SIZE,
  MAX_TOTAL_FILE_SIZE,
} from "@/lib/validations/media-submission";

import { createR2UploadUrl } from "@/lib/storage/r2";
import { createSubmissionUploadToken } from "@/lib/security/submission-token";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

import { checkRateLimit, getRateLimitHeaders } from "@/lib/security/rate-limit";

// -----------------------------------------------------------------------------
// Configuración
// -----------------------------------------------------------------------------

const UPLOAD_PREFIX = "contributions/";

// Extensiones autorizadas según media-extensions.json.
const ALLOWED_EXTENSIONS = new Set(Object.values(mediaExtensions).flat());

// Tipos MIME asignados por el servidor según la extensión.
// No confiamos en el Content-Type proporcionado por el navegador.
const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  // Imágenes
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",

  // Videos
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".ogv": "video/ogg",
  ".mov": "video/quicktime",

  // Audios
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".flac": "audio/flac",

  // Documentos
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".odt": "application/vnd.oasis.opendocument.text",
  ".txt": "text/plain",
  ".rtf": "application/rtf",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".csv": "text/csv",
};

// -----------------------------------------------------------------------------
// Esquema de la solicitud
// -----------------------------------------------------------------------------

const uploadRequestSchema = z
  .object({
    turnstileToken: z.string().min(1).max(2048),

    files: z
      .array(
        z.object({
          name: z
            .string()
            .trim()
            .min(1, "El nombre del archivo es obligatorio.")
            .max(255, "El nombre del archivo es demasiado largo.")
            .refine(
              (name) => !/[\\/\u0000-\u001f\u007f]/.test(name),
              "El nombre del archivo contiene caracteres no permitidos.",
            ),

          size: z
            .number()
            .int()
            .positive("El archivo debe contener datos.")
            .max(MAX_FILE_SIZE, "Cada archivo puede pesar como máximo 10 MB."),
        }),
      )
      .max(MAX_FILES, `Podés cargar un máximo de ${MAX_FILES} archivos.`),
  })
  .strict()
  .superRefine((data, ctx) => {
    const totalSize = data.files.reduce((total, file) => total + file.size, 0);

    if (totalSize > MAX_TOTAL_FILE_SIZE) {
      ctx.addIssue({
        code: "custom",
        path: ["files"],
        message: "El tamaño total no puede superar los 20 MB.",
      });
    }
  });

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
// Utilidades
// -----------------------------------------------------------------------------

function getFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");

  if (lastDot <= 0) return "";

  return fileName.slice(lastDot).toLowerCase();
}

// -----------------------------------------------------------------------------
// POST /api/media-submissions/upload-url
// -----------------------------------------------------------------------------

export async function POST(request: Request) {
  // Protección temporal: no habilitar este endpoint en producción
  // hasta implementar Turnstile y limitación de solicitudes.
  if (process.env.NODE_ENV === "production") {
    return jsonResponse(
      {
        error: "La recepción de archivos todavía no está habilitada.",
      },
      503,
    );
  }

  // ---------------------------------------------------------------------------
  // Rate limiting
  // ---------------------------------------------------------------------------

  try {
    const decision = await checkRateLimit(request, "upload-url");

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

  if (
    !process.env.RESEND_API_KEY?.trim() ||
    !process.env.EMAIL_FROM?.trim() ||
    !process.env.MEDIA_SUBMISSIONS_TO?.trim()
  ) {
    return jsonResponse(
      {
        error:
          "La recepción de contribuciones todavía no está configurada. El servicio de correo no está disponible.",
      },
      503,
    );
  }

  // Comprobar el tipo de contenido.
  const requestContentType = request.headers.get("content-type") ?? "";

  if (!requestContentType.toLowerCase().includes("application/json")) {
    return jsonResponse(
      {
        error: "La solicitud debe utilizar el formato application/json.",
      },
      415,
    );
  }

  // Limitar el tamaño de los metadatos recibidos.
  const contentLength = Number(request.headers.get("content-length") ?? 0);

  if (Number.isFinite(contentLength) && contentLength > 16 * 1024) {
    return jsonResponse(
      {
        error: "La solicitud supera el tamaño permitido.",
      },
      413,
    );
  }

  // Leer el cuerpo JSON.
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      {
        error: "No se pudo interpretar el contenido de la solicitud.",
      },
      400,
    );
  }

  // Validar los datos recibidos.
  const validation = uploadRequestSchema.safeParse(body);

  if (!validation.success) {
    return jsonResponse(
      {
        error: "Los archivos enviados no cumplen las condiciones requeridas.",
        details: validation.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      400,
    );
  }

  const files = validation.data.files;

  // ---------------------------------------------------------------------------
  // Verificación antispam
  // ---------------------------------------------------------------------------

  let turnstileValid: boolean;

  try {
    turnstileValid = await verifyTurnstileToken(validation.data.turnstileToken);
  } catch (error) {
    console.error("[media-submissions/upload-url] Turnstile:", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return jsonResponse(
      {
        error:
          "No se pudo verificar la protección antispam. Intentá nuevamente.",
      },
      503,
    );
  }

  if (!turnstileValid) {
    return jsonResponse(
      {
        error:
          "La verificación de seguridad no fue válida o ha expirado. Volvé a intentarlo.",
      },
      403,
    );
  }

  // Comprobar extensiones y tipos MIME.
  const invalidFiles: {
    index: number;
    name: string;
    message: string;
  }[] = [];

  const validatedFiles = files.map((file, index) => {
    const extension = getFileExtension(file.name);

    if (!ALLOWED_EXTENSIONS.has(extension)) {
      invalidFiles.push({
        index,
        name: file.name,
        message: "El formato del archivo no está permitido.",
      });

      return null;
    }

    const contentType = CONTENT_TYPE_BY_EXTENSION[extension];

    if (!contentType) {
      invalidFiles.push({
        index,
        name: file.name,
        message: "No se pudo determinar el tipo de archivo.",
      });

      return null;
    }

    return {
      ...file,
      extension,
      contentType,
    };
  });

  if (invalidFiles.length > 0) {
    return jsonResponse(
      {
        error: "Uno o más archivos tienen formatos no admitidos.",
        details: invalidFiles,
      },
      400,
    );
  }

  // Identificador generado exclusivamente por el servidor.
  const submissionId = randomUUID();

  try {
    // Generar una URL firmada diferente para cada archivo.
    const signedFiles = await Promise.all(
      validatedFiles.map(async (file, index) => {
        if (!file) {
          throw new Error("Se encontró un archivo inválido.");
        }

        const objectKey = `${UPLOAD_PREFIX}${submissionId}/${randomUUID()}${file.extension}`;

        const upload = await createR2UploadUrl(objectKey, file.contentType);

        return {
          index,
          uploadId: randomUUID(),
          originalName: file.name,
          size: file.size,
          contentType: file.contentType,
          key: objectKey,
          uploadUrl: upload.url,
          method: upload.method,
          headers: upload.headers,
          expiresIn: upload.expiresIn,
        };
      }),
    );

    const uploadToken = createSubmissionUploadToken({
      submissionId,
      files: signedFiles.map((file) => ({
        key: file.key,
        originalName: file.originalName,
        size: file.size,
        contentType: file.contentType,
      })),
    });

    return jsonResponse(
      {
        success: true,
        submissionId,
        uploadToken: uploadToken.token,
        uploadTokenExpiresAt: uploadToken.expiresAt,
        files: signedFiles,
      },
      201,
    );
  } catch (error) {
    console.error(
      "[media-submissions/upload-url]",
      error instanceof Error ? error.message : "Error desconocido",
    );

    return jsonResponse(
      {
        error: "No se pudieron preparar las cargas. Intentá nuevamente.",
      },
      500,
    );
  }
}
