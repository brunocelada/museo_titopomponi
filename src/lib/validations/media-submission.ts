import { z } from "zod";

import mediaExtensions from "@/config/media-extensions.json";

import { PRIVACY_NOTICE_VERSION } from "@/config/privacy-notice";

// -----------------------------------------------------------------------------
// Configuración
// -----------------------------------------------------------------------------

export const MAX_FILES = 5;

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export const MAX_TOTAL_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

const ALLOWED_EXTENSIONS = new Set(Object.values(mediaExtensions).flat());

// -----------------------------------------------------------------------------
// Tipos de material
// -----------------------------------------------------------------------------

export const MEDIA_SUBMISSION_TYPES = [
  { value: "photograph", label: "Fotografía" },
  { value: "document", label: "Documento" },
  { value: "video", label: "Video" },
  { value: "audio", label: "Audio" },
  { value: "object", label: "Objeto histórico" },
  { value: "testimony", label: "Testimonio o recuerdo" },
  { value: "artwork", label: "Obra de arte" },
  { value: "other", label: "Otro" },
] as const;

export const CONTACT_METHODS = [
  { value: "email", label: "Correo electrónico" },
  { value: "phone", label: "WhatsApp / teléfono" },
] as const;

// -----------------------------------------------------------------------------
// Validación de archivos
// -----------------------------------------------------------------------------

const submissionFileSchema = z
  .custom<File>(
    (value): value is File =>
      typeof File !== "undefined" && value instanceof File,
    { message: "El archivo seleccionado no es válido." },
  )
  .superRefine((file, ctx) => {
    const extensionIndex = file.name.lastIndexOf(".");
    const extension =
      extensionIndex >= 0 ? file.name.slice(extensionIndex).toLowerCase() : "";

    if (!ALLOWED_EXTENSIONS.has(extension)) {
      ctx.addIssue({
        code: "custom",
        message: `El formato de "${file.name}" no está permitido.`,
      });
    }

    if (file.size === 0) {
      ctx.addIssue({
        code: "custom",
        message: `"${file.name}" está vacío.`,
      });
    }

    if (file.size > MAX_FILE_SIZE) {
      ctx.addIssue({
        code: "custom",
        message: `"${file.name}" supera el límite de 10 MB.`,
      });
    }
  });

// -----------------------------------------------------------------------------
// Esquema principal
// -----------------------------------------------------------------------------

export const mediaSubmissionSchema = z
  .object({
    // Datos del remitente
    fullName: z
      .string()
      .trim()
      .min(2, "Ingresá tu nombre completo.")
      .max(120, "El nombre no puede superar los 120 caracteres."),

    email: z
      .string()
      .trim()
      .email("Ingresá una dirección de correo válida.")
      .max(254, "La dirección de correo es demasiado larga."),

    phone: z
      .string()
      .trim()
      .max(30, "El número de teléfono es demasiado largo."),

    // Información del material
    title: z
      .string()
      .trim()
      .min(2, "Ingresá un título para el material.")
      .max(160, "El título no puede superar los 160 caracteres."),

    materialType: z.enum([
      "photograph",
      "document",
      "video",
      "audio",
      "object",
      "testimony",
      "artwork",
      "other",
      "",
    ]),

    description: z
      .string()
      .trim()
      .max(3000, "La descripción no puede superar los 3000 caracteres."),

    dateOrPeriod: z
      .string()
      .trim()
      .max(100, "El período no puede superar los 100 caracteres."),

    location: z
      .string()
      .trim()
      .max(150, "La ubicación no puede superar los 150 caracteres."),

    files: z
      .array(submissionFileSchema)
      .max(MAX_FILES, `Podés adjuntar hasta ${MAX_FILES} archivos.`)
      .superRefine((files, ctx) => {
        const totalSize = files.reduce((total, file) => total + file.size, 0);

        if (totalSize > MAX_TOTAL_FILE_SIZE) {
          ctx.addIssue({
            code: "custom",
            message: "El tamaño total de los archivos supera los 20 MB.",
          });
        }
      }),

    additionalComments: z
      .string()
      .trim()
      .max(2000, "Los comentarios no pueden superar los 2000 caracteres."),

    // Solicitud de contacto privado
    contactRequested: z.boolean(),

    contactMethods: z.array(z.enum(["email", "phone"])),

    // Declaraciones del aviso de privacidad
    adultConfirmed: z.boolean().refine((value) => value, {
      message: "Debés declarar que sos mayor de 18 años.",
    }),

    materialRightsConfirmed: z.boolean().refine((value) => value, {
      message:
        "Debés confirmar que tenés autorización para compartir el material.",
    }),

    privacyAccepted: z.boolean().refine((value) => value, {
      message: "Debés aceptar el aviso de privacidad.",
    }),

    privacyNoticeVersion: z.literal(PRIVACY_NOTICE_VERSION),

    privacyNoticeAcceptedAt: z.iso.datetime({
      message: "La fecha de aceptación del aviso no es válida.",
    }),
  })
  .superRefine((data, ctx) => {
    // Validación condicional del teléfono
    if (data.phone && !/^[+()\d\s.-]{7,30}$/.test(data.phone)) {
      ctx.addIssue({
        code: "custom",
        path: ["phone"],
        message: "Ingresá un número de teléfono válido.",
      });
    }

    // Si solicita contacto, debe seleccionar al menos un medio.
    if (data.contactRequested && data.contactMethods.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["contactMethods"],
        message: "Seleccioná al menos un medio de contacto.",
      });
    }

    // Si selecciona WhatsApp/teléfono, debe proporcionar su número.
    if (
      data.contactRequested &&
      data.contactMethods.includes("phone") &&
      !data.phone
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["phone"],
        message: "Ingresá tu número para que podamos contactarte.",
      });
    }
  });

// Tipo inferido automáticamente desde Zod
export type MediaSubmissionFormValues = z.infer<typeof mediaSubmissionSchema>;
