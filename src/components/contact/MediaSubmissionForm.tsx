"use client";

import { useState, type ChangeEvent, type DragEvent } from "react";
import {
  CheckCircle2,
  FileText,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useForm,
  useWatch,
  type SubmitErrorHandler,
  type SubmitHandler,
} from "react-hook-form";

import mediaExtensions from "@/config/media-extensions.json";
import PrivacyNoticeDialog from "@/components/contact/PrivacyNoticeDialog";
import { PRIVACY_NOTICE_VERSION } from "@/config/privacy-notice";

import {
  CONTACT_METHODS,
  MAX_FILES,
  MAX_FILE_SIZE,
  MAX_TOTAL_FILE_SIZE,
  MEDIA_SUBMISSION_TYPES,
  mediaSubmissionSchema,
  type MediaSubmissionFormValues,
} from "@/lib/validations/media-submission";

import { Turnstile } from "@marsidev/react-turnstile";

// -----------------------------------------------------------------------------
// Configuración visual y formatos
// -----------------------------------------------------------------------------

const ACCEPTED_FILE_TYPES = Object.values(mediaExtensions).flat().join(",");

const DEFAULT_VALUES: MediaSubmissionFormValues = {
  fullName: "",
  email: "",
  phone: "",
  title: "",
  materialType: "",
  description: "",
  dateOrPeriod: "",
  location: "",
  files: [],
  additionalComments: "",
  contactRequested: false,
  contactMethods: [],
  adultConfirmed: false,
  materialRightsConfirmed: false,
  privacyAccepted: false,
  privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
  privacyNoticeAcceptedAt: "",
};

const inputClassName =
  "w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-foreground/40 focus:border-secondary focus:ring-2 focus:ring-secondary/20";

const labelClassName = "mb-1.5 block text-sm font-medium text-foreground";

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;

  return (
    <p role="alert" className="mt-1.5 text-xs text-red-600">
      {message}
    </p>
  );
}

interface UploadFileAuthorization {
  index: number;
  originalName: string;
  size: number;
  uploadUrl: string;
  method: "PUT";
  headers: {
    "Content-Type": string;
  };
}

interface UploadAuthorizationResponse {
  success: true;
  submissionId: string;
  uploadToken: string;
  uploadTokenExpiresAt: number;
  files: UploadFileAuthorization[];
}

async function readApiResponse(
  response: Response,
): Promise<Record<string, unknown>> {
  const payload: unknown = await response.json().catch(() => null);

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return {};
  }

  return payload as Record<string, unknown>;
}

function isUploadFileAuthorization(
  value: unknown,
): value is UploadFileAuthorization {
  if (!value || typeof value !== "object") return false;

  const file = value as Record<string, unknown>;
  const headers = file.headers;

  return (
    Number.isInteger(file.index) &&
    typeof file.originalName === "string" &&
    typeof file.size === "number" &&
    typeof file.uploadUrl === "string" &&
    file.method === "PUT" &&
    !!headers &&
    typeof headers === "object" &&
    typeof (headers as Record<string, unknown>)["Content-Type"] === "string"
  );
}

function isUploadAuthorizationResponse(
  value: Record<string, unknown>,
): value is Record<string, unknown> & UploadAuthorizationResponse {
  return (
    value.success === true &&
    typeof value.submissionId === "string" &&
    typeof value.uploadToken === "string" &&
    typeof value.uploadTokenExpiresAt === "number" &&
    Array.isArray(value.files) &&
    value.files.every(isUploadFileAuthorization)
  );
}

// -----------------------------------------------------------------------------
// Formulario
// -----------------------------------------------------------------------------

export default function MediaSubmissionForm() {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [noticeAccepted, setNoticeAccepted] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);

  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const [formFeedback, setFormFeedback] = useState("");
  const [formFeedbackType, setFormFeedbackType] = useState<
    "success" | "error" | null
  >(null);

  const [submissionProgress, setSubmissionProgress] = useState("");

  const {
    control,
    register,
    handleSubmit,
    setValue,
    getValues,
    reset,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<MediaSubmissionFormValues>({
    resolver: zodResolver(mediaSubmissionSchema),
    defaultValues: DEFAULT_VALUES,
    mode: "onBlur",
    reValidateMode: "onChange",
  });

  const contactRequested = useWatch({
    control,
    name: "contactRequested",
  });

  const contactMethods =
    useWatch({
      control,
      name: "contactMethods",
    }) ?? [];

  const selectedFiles =
    useWatch({
      control,
      name: "files",
    }) ?? [];

  const fullName = useWatch({
    control,
    name: "fullName",
  });

  const email = useWatch({
    control,
    name: "email",
  });

  const title = useWatch({
    control,
    name: "title",
  });

  const requiredFieldsCompleted = Boolean(
    fullName?.trim() && email?.trim() && title?.trim(),
  );

  const individualFileErrors = Array.isArray(errors.files) ? errors.files : [];

  const totalFileSize = selectedFiles.reduce(
    (total, file) => total + file.size,
    0,
  );

  // TURNSTILE
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  const [turnstileWidgetVersion, setTurnstileWidgetVersion] = useState(0);

  const [turnstileError, setTurnstileError] = useState("");

  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  // ---------------------------------------------------------------------------
  // Archivos
  // ---------------------------------------------------------------------------

  function addFiles(newFiles: File[]) {
    if (newFiles.length === 0) return;

    const currentFiles = getValues("files") ?? [];

    setValue("files", [...currentFiles, ...newFiles], {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  }

  function handleFilesChange(event: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.currentTarget.files ?? []));

    // Permite volver a seleccionar un archivo eliminado anteriormente.
    event.currentTarget.value = "";
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDraggingFiles(true);
  }

  function handleDragLeave(event: DragEvent<HTMLLabelElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDraggingFiles(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDraggingFiles(false);

    addFiles(Array.from(event.dataTransfer.files));
  }

  function removeFile(index: number) {
    const currentFiles = getValues("files") ?? [];
    const nextFiles = currentFiles.filter(
      (_, fileIndex) => fileIndex !== index,
    );

    setValue("files", nextFiles, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });

    void trigger("files");
  }

  // ---------------------------------------------------------------------------
  // Medios de contacto
  // ---------------------------------------------------------------------------

  function toggleContactMethod(
    method: (typeof CONTACT_METHODS)[number]["value"],
    checked: boolean,
  ) {
    const currentMethods = getValues("contactMethods") ?? [];

    const nextMethods = checked
      ? [...currentMethods, method]
      : currentMethods.filter((item) => item !== method);

    setValue("contactMethods", nextMethods, {
      shouldDirty: true,
      shouldValidate: true,
    });

    if (method === "phone") {
      void trigger("phone");
    }
  }

  // ---------------------------------------------------------------------------
  // Aviso de privacidad
  // ---------------------------------------------------------------------------

  function acceptNotice() {
    setValue("adultConfirmed", true, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setValue("materialRightsConfirmed", true, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setValue("privacyAccepted", true, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setValue("privacyNoticeVersion", PRIVACY_NOTICE_VERSION, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setValue("privacyNoticeAcceptedAt", new Date().toISOString(), {
      shouldDirty: true,
      shouldValidate: true,
    });

    setNoticeAccepted(true);
    setFormFeedback("");
    setFormFeedbackType(null);
  }

  function revokeNoticeAcceptance() {
    setValue("adultConfirmed", false, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setValue("materialRightsConfirmed", false, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setValue("privacyAccepted", false, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setValue("privacyNoticeVersion", PRIVACY_NOTICE_VERSION, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setValue("privacyNoticeAcceptedAt", "", {
      shouldDirty: true,
      shouldValidate: true,
    });

    setNoticeAccepted(false);
    setFormFeedback("");
    setFormFeedbackType(null);
  }

  // ---------------------------------------------------------------------------
  // Restablecimiento
  // ---------------------------------------------------------------------------

  function clearForm() {
    reset(DEFAULT_VALUES);
    setNoticeAccepted(false);
    setPrivacyOpen(false);
    setFormFeedback("");
    setFormFeedbackType(null);
    setSubmissionProgress("");
    setResetVersion((version) => version + 1);

    setTurnstileToken(null);
    setTurnstileError("");
    setTurnstileWidgetVersion((version) => version + 1);
  }

  // ---------------------------------------------------------------------------
  // ENVÍO FINAL DEL FORMULARIO
  // ---------------------------------------------------------------------------
  const onValid: SubmitHandler<MediaSubmissionFormValues> = async (data) => {
    setFormFeedback("");
    setFormFeedbackType(null);

    let activeAuthorization: UploadAuthorizationResponse | null = null;
    let submissionConfirmed = false;
    let preserveUploads = false;

    if (!turnstileToken) {
      setFormFeedbackType("error");
      setFormFeedback("Completá la verificación de seguridad.");
      return;
    }

    try {
      const { files, ...formData } = data;

      // -----------------------------------------------------------------------
      // 1. Solicitar autorización de carga
      // -----------------------------------------------------------------------

      setSubmissionProgress("Preparando la contribución...");

      let authorizationResponse: Response;

      try {
        authorizationResponse = await fetch(
          "/api/media-submissions/upload-url",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              turnstileToken,
              files: files.map((file) => ({
                name: file.name,
                size: file.size,
              })),
            }),
          },
        );
      } finally {
        setTurnstileToken(null);
        setTurnstileWidgetVersion((version) => version + 1);
      }

      const authorizationBody = await readApiResponse(authorizationResponse);

      if (!authorizationResponse.ok) {
        throw new Error(
          typeof authorizationBody.error === "string"
            ? authorizationBody.error
            : "No se pudo preparar la carga de archivos.",
        );
      }

      if (!isUploadAuthorizationResponse(authorizationBody)) {
        throw new Error(
          "El servidor devolvió una autorización de carga inválida.",
        );
      }

      const authorization = authorizationBody;
      activeAuthorization = authorization;

      if (authorization.files.length !== files.length) {
        throw new Error(
          "La cantidad de archivos autorizados no coincide con la seleccionada.",
        );
      }

      // -----------------------------------------------------------------------
      // 2. Subir los archivos directamente a R2
      // -----------------------------------------------------------------------

      for (let index = 0; index < authorization.files.length; index += 1) {
        const authorizedFile = authorization.files[index];
        const file = files[authorizedFile.index];

        if (
          !file ||
          file.name !== authorizedFile.originalName ||
          file.size !== authorizedFile.size
        ) {
          throw new Error(
            "No se pudo relacionar uno de los archivos con su autorización.",
          );
        }

        setSubmissionProgress(
          `Subiendo archivo ${index + 1} de ${files.length}: ${file.name}`,
        );

        const uploadResponse = await fetch(authorizedFile.uploadUrl, {
          method: authorizedFile.method,
          headers: authorizedFile.headers,
          body: file,
        });

        if (!uploadResponse.ok) {
          throw new Error(
            `No se pudo cargar "${file.name}" (HTTP ${uploadResponse.status}). Revisá la conexión e intentá nuevamente.`,
          );
        }
      }

      // -----------------------------------------------------------------------
      // 3. Enviar los datos y el token firmado al servidor
      // -----------------------------------------------------------------------

      setSubmissionProgress(
        "Verificando archivos y enviando la contribución...",
      );

      const submissionResponse = await fetch("/api/media-submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          submissionId: authorization.submissionId,
          uploadToken: authorization.uploadToken,
          form: formData,
        }),
      });

      const submissionBody = await readApiResponse(submissionResponse);

      if (!submissionResponse.ok) {
        preserveUploads = submissionBody.preserveUploads === true;

        throw new Error(
          typeof submissionBody.error === "string"
            ? submissionBody.error
            : "No se pudo completar el envío de la contribución.",
        );
      }

      if (
        submissionBody.success !== true ||
        typeof submissionBody.message !== "string"
      ) {
        throw new Error("El servidor no confirmó correctamente la recepción.");
      }
      submissionConfirmed = true;

      // -----------------------------------------------------------------------
      // 4. Confirmar y limpiar el formulario
      // -----------------------------------------------------------------------

      reset(DEFAULT_VALUES);

      setTurnstileToken(null);
      setTurnstileError("");
      setTurnstileWidgetVersion((version) => version + 1);

      setNoticeAccepted(false);
      setPrivacyOpen(false);
      setResetVersion((version) => version + 1);

      setFormFeedbackType("success");
      setFormFeedback(
        `${submissionBody.message} Tu identificador de recepción es ${authorization.submissionId}.`,
      );
    } catch (error) {
      let cleanupWarning = "";

      // Si la contribución no se confirmó, intentar eliminar las cargas
      // que hayan quedado almacenadas en R2.
      if (activeAuthorization && !submissionConfirmed && !preserveUploads) {
        try {
          const cancellationResponse = await fetch(
            "/api/media-submissions/cancel",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                submissionId: activeAuthorization.submissionId,
                uploadToken: activeAuthorization.uploadToken,
              }),
            },
          );

          // HTTP 409 significa que el envío ya fue reservado por el servidor.
          // En ese caso no debemos intentar eliminar sus archivos.
          if (!cancellationResponse.ok && cancellationResponse.status !== 409) {
            cleanupWarning =
              " No pudimos confirmar la eliminación de todas las cargas temporales.";
          }
        } catch {
          cleanupWarning =
            " No pudimos contactar al servidor para limpiar las cargas temporales.";
        }
      }

      setFormFeedbackType("error");

      setFormFeedback(
        `${error instanceof Error ? error.message : "Ocurrió un error inesperado."}${cleanupWarning}`,
      );
    } finally {
      setSubmissionProgress("");
    }
  };

  const onInvalid: SubmitErrorHandler<MediaSubmissionFormValues> = (
    formErrors,
  ) => {
    const targetId = formErrors.files
      ? "submission-files-section"
      : formErrors.contactMethods
        ? "submission-contact-section"
        : null;

    if (!targetId) return;

    const target = document.getElementById(targetId);

    target?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });

    target?.focus({ preventScroll: true });
  };

  return (
    <>
      <form
        onSubmit={handleSubmit(onValid, onInvalid)}
        noValidate
        className="mx-auto max-w-4xl space-y-10"
      >
        {/* ----------------------------------------------------------------- */}
        {/* Datos personales */}
        {/* ----------------------------------------------------------------- */}

        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-tertiary">
              Tus datos de contacto
            </h2>

            <p className="mt-1 text-sm text-foreground/65">
              Necesitamos algunos datos para identificar tu contribución y poder
              responderte.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="fullName" className={labelClassName}>
                Nombre completo <span className="text-red-600">*</span>
              </label>

              <input
                id="fullName"
                type="text"
                autoComplete="name"
                placeholder="Ingresá tu nombre y apellido"
                className={inputClassName}
                aria-invalid={Boolean(errors.fullName)}
                {...register("fullName")}
              />

              <FieldError message={errors.fullName?.message} />
            </div>

            <div>
              <label htmlFor="email" className={labelClassName}>
                Correo electrónico <span className="text-red-600">*</span>
              </label>

              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="correo@ejemplo.com"
                className={inputClassName}
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />

              <FieldError message={errors.email?.message} />
            </div>

            <div>
              <label htmlFor="phone" className={labelClassName}>
                Celular / WhatsApp
              </label>

              <input
                id="phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                placeholder="+54 9 ..."
                className={inputClassName}
                aria-invalid={Boolean(errors.phone)}
                {...register("phone")}
              />

              <FieldError message={errors.phone?.message} />
            </div>
          </div>
        </section>

        <div className="border-t border-border" />

        {/* ----------------------------------------------------------------- */}
        {/* Información del material */}
        {/* ----------------------------------------------------------------- */}

        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-tertiary">
              El material que querés compartir
            </h2>

            <p className="mt-1 text-sm text-foreground/65">
              Contanos qué historia, recuerdo o material te gustaría compartir
              con el museo.
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <label htmlFor="title" className={labelClassName}>
                Título del registro <span className="text-red-600">*</span>
              </label>

              <input
                id="title"
                type="text"
                placeholder="Ej. Fotografía de la antigua estación"
                className={inputClassName}
                aria-invalid={Boolean(errors.title)}
                {...register("title")}
              />

              <FieldError message={errors.title?.message} />
            </div>

            <div>
              <label htmlFor="materialType" className={labelClassName}>
                Tipo de material
              </label>

              <select
                id="materialType"
                className={inputClassName}
                {...register("materialType")}
              >
                <option value="">Seleccioná una categoría</option>

                {MEDIA_SUBMISSION_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>

              <FieldError message={errors.materialType?.message} />
            </div>

            <div>
              <label htmlFor="description" className={labelClassName}>
                Descripción
              </label>

              <textarea
                id="description"
                rows={5}
                placeholder="Contanos la historia detrás del material, su origen o cualquier información que consideres importante."
                className={`${inputClassName} resize-y`}
                {...register("description")}
              />

              <FieldError message={errors.description?.message} />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="dateOrPeriod" className={labelClassName}>
                  Fecha o período aproximado
                </label>

                <input
                  id="dateOrPeriod"
                  type="text"
                  placeholder="Ej. Década de 1960"
                  className={inputClassName}
                  {...register("dateOrPeriod")}
                />

                <FieldError message={errors.dateOrPeriod?.message} />
              </div>

              <div>
                <label htmlFor="location" className={labelClassName}>
                  Lugar relacionado
                </label>

                <input
                  id="location"
                  type="text"
                  placeholder="Ej. Mariano H. Alfonzo"
                  className={inputClassName}
                  {...register("location")}
                />

                <FieldError message={errors.location?.message} />
              </div>
            </div>
          </div>
        </section>

        <div className="border-t border-border" />

        {/* ----------------------------------------------------------------- */}
        {/* Archivos */}
        {/* ----------------------------------------------------------------- */}

        <section id="submission-files-section" className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold text-tertiary">
              Archivos adjuntos
            </h2>

            <p className="mt-1 text-sm text-foreground/65">
              Podés compartir fotografías, documentos, videos, audios y otros
              materiales. Esta sección es opcional.
            </p>
          </div>

          <label
            htmlFor="submissionFiles"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center transition-colors ${
              isDraggingFiles
                ? "border-secondary bg-secondary/10"
                : "border-border bg-surface hover:border-secondary hover:bg-surface-secondary"
            }`}
          >
            <Upload size={32} className="text-secondary" />

            <span className="mt-3 text-sm font-semibold text-tertiary">
              {isDraggingFiles
                ? "Soltá los archivos para adjuntarlos"
                : "Arrastrá archivos aquí o hacé clic para seleccionarlos"}
            </span>

            <span className="mt-1 text-xs text-foreground/60">
              Podés seleccionar varios archivos a la vez.
            </span>

            <span className="mt-3 text-xs text-foreground/50">
              Máximo {MAX_FILES} archivos · {formatFileSize(MAX_FILE_SIZE)} por
              archivo · {formatFileSize(MAX_TOTAL_FILE_SIZE)} en total.
            </span>

            <input
              id="submissionFiles"
              type="file"
              multiple
              accept={ACCEPTED_FILE_TYPES}
              onChange={handleFilesChange}
              className="sr-only"
            />
          </label>

          {selectedFiles.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">
                  Archivos seleccionados ({selectedFiles.length}/{MAX_FILES})
                </p>

                <p className="text-xs text-foreground/60">
                  Total: {formatFileSize(totalFileSize)}
                </p>
              </div>

              <ul className="divide-y divide-border rounded-lg border border-border">
                {selectedFiles.map((file, index) => {
                  const fileErrorMessage = individualFileErrors[index]?.message;

                  return (
                    <li
                      key={`${file.name}-${file.size}-${index}`}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText
                          size={20}
                          className="shrink-0 text-secondary"
                        />

                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {file.name}
                          </p>

                          <p className="text-xs text-foreground/55">
                            {formatFileSize(file.size)}
                          </p>
                          {typeof fileErrorMessage === "string" && (
                            <p
                              role="alert"
                              className="mt-1 text-xs text-red-600"
                            >
                              {fileErrorMessage}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFile(index)}
                        aria-label={`Eliminar ${file.name}`}
                        className="shrink-0 rounded-md p-2 text-foreground/55 transition-colors hover:bg-red-500/10 hover:text-red-600"
                      >
                        <Trash2 size={18} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <FieldError
            message={
              typeof errors.files?.message === "string"
                ? errors.files.message
                : undefined
            }
          />

          <p className="text-xs leading-relaxed text-foreground/55">
            Formatos admitidos: {ACCEPTED_FILE_TYPES.replaceAll(",", ", ")}. Los
            archivos de mayor tamaño podrán coordinarse posteriormente mediante
            contacto privado.
          </p>
        </section>

        <div className="border-t border-border" />

        {/* ----------------------------------------------------------------- */}
        {/* Comentarios */}
        {/* ----------------------------------------------------------------- */}

        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold text-tertiary">
              Información adicional
            </h2>

            <p className="mt-1 text-sm text-foreground/65">
              Podés agregar cualquier otro comentario que ayude al museo a
              comprender o contextualizar tu contribución.
            </p>
          </div>

          <div>
            <label htmlFor="additionalComments" className={labelClassName}>
              Comentarios adicionales
            </label>

            <textarea
              id="additionalComments"
              rows={4}
              placeholder="Escribí aquí cualquier información adicional..."
              className={`${inputClassName} resize-y`}
              {...register("additionalComments")}
            />

            <FieldError message={errors.additionalComments?.message} />
          </div>
        </section>

        <div className="border-t border-border" />

        {/* ----------------------------------------------------------------- */}
        {/* Solicitud de contacto */}
        {/* ----------------------------------------------------------------- */}

        <section
          id="submission-contact-section"
          tabIndex={-1}
          className="space-y-4 outline-none"
        >
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-surface p-4">
            <input
              type="checkbox"
              className="mt-1 size-4 shrink-0 accent-primary"
              {...register("contactRequested")}
            />

            <span>
              <span className="block text-sm font-semibold text-foreground">
                Quiero que el museo me contacte
              </span>

              <span className="mt-1 block text-sm leading-relaxed text-foreground/65">
                Para brindar más información, ampliar mi contribución o
                coordinar el envío de archivos de mayor tamaño.
              </span>
            </span>
          </label>

          {contactRequested && (
            <div className="space-y-3 rounded-lg border border-border p-4">
              <p className="text-sm font-medium text-foreground">
                ¿Por qué medio preferís que te contactemos?{" "}
                <span className="text-red-600">*</span>
              </p>

              {CONTACT_METHODS.map((method) => (
                <label
                  key={method.value}
                  className="flex cursor-pointer items-center gap-3"
                >
                  <input
                    type="checkbox"
                    checked={contactMethods.includes(method.value)}
                    onChange={(event) =>
                      toggleContactMethod(method.value, event.target.checked)
                    }
                    className="size-4 accent-primary"
                  />

                  <span className="text-sm text-foreground/75">
                    {method.label}
                  </span>
                </label>
              ))}

              <FieldError message={errors.contactMethods?.message} />

              <p className="text-xs leading-relaxed text-foreground/55">
                Si seleccionás WhatsApp / teléfono, deberás completar el campo
                de celular.
              </p>
            </div>
          )}
        </section>

        <div className="border-t border-border" />

        {/* ----------------------------------------------------------------- */}
        {/* Aviso de privacidad */}
        {/* ----------------------------------------------------------------- */}

        <section className="space-y-4">
          <div className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck
                size={25}
                className="mt-0.5 shrink-0 text-secondary"
              />

              <div className="min-w-0">
                <h2 className="font-semibold text-tertiary">
                  Privacidad y autorizaciones
                </h2>

                <p className="mt-1 text-sm leading-relaxed text-foreground/65">
                  Antes de continuar, es necesario leer y aceptar el aviso de
                  privacidad y las condiciones para compartir materiales con el
                  museo.
                </p>

                <button
                  type="button"
                  onClick={() => setPrivacyOpen(true)}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-secondary underline-offset-4 hover:underline"
                >
                  {noticeAccepted
                    ? "Aviso aceptado · Ver o revisar"
                    : "Leer y aceptar aviso de privacidad"}
                  <FileText size={17} />
                </button>

                {noticeAccepted && (
                  <p className="mt-3 flex items-center gap-2 text-sm font-medium text-green-700">
                    <CheckCircle2 size={17} />
                    Las tres declaraciones fueron aceptadas.
                  </p>
                )}
              </div>
            </div>
          </div>

          {!noticeAccepted && (
            <p className="text-xs text-foreground/55">
              No podrás continuar hasta aceptar las tres declaraciones del
              aviso.
            </p>
          )}
        </section>

        {/* ----------------------------------------------------------------- */}
        {/* Protección antispam */}
        {/* ----------------------------------------------------------------- */}

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-tertiary">
              Verificación de seguridad
            </h2>

            <p className="mt-1 text-sm text-foreground/65">
              Para proteger el formulario y evitar envíos automatizados,
              necesitamos verificar que la solicitud sea legítima.
            </p>
          </div>

          {turnstileSiteKey ? (
            <div className="space-y-2">
              <Turnstile
                key={turnstileWidgetVersion}
                siteKey={turnstileSiteKey}
                options={{
                  action: "media_submission_upload",
                  language: "es",
                  theme: "light",
                  size: "flexible",
                  refreshExpired: "auto",
                }}
                onSuccess={(token) => {
                  setTurnstileToken(token);
                  setTurnstileError("");
                }}
                onExpire={() => {
                  setTurnstileToken(null);
                  setTurnstileError(
                    "La verificación expiró. Completala nuevamente.",
                  );
                }}
                onError={() => {
                  setTurnstileToken(null);
                  setTurnstileError(
                    "No se pudo completar la verificación. Revisá tu conexión e intentá nuevamente.",
                  );
                }}
              />

              {turnstileToken ? (
                <p className="text-sm font-medium text-green-700">
                  <CheckCircle2 size={16} className="mr-1 inline" />
                  Verificación completada.
                </p>
              ) : (
                <p className="text-xs text-foreground/55">
                  Completá la verificación para habilitar el envío.
                </p>
              )}

              {turnstileError && (
                <p role="alert" className="text-sm text-red-600">
                  {turnstileError}
                </p>
              )}
            </div>
          ) : (
            <p role="alert" className="text-sm text-red-600">
              La protección antispam no está configurada. No se puede enviar el
              formulario.
            </p>
          )}
        </section>

        {/* ----------------------------------------------------------------- */}
        {/* Acciones */}
        {/* ----------------------------------------------------------------- */}

        <section className="space-y-4">
          {isSubmitting && submissionProgress && (
            <p
              role="status"
              aria-live="polite"
              className="text-center text-sm text-secondary"
            >
              {submissionProgress}
            </p>
          )}

          {formFeedback && (
            <div
              role={formFeedbackType === "error" ? "alert" : "status"}
              aria-live={formFeedbackType === "error" ? "assertive" : "polite"}
              className={`rounded-lg border p-4 text-sm leading-relaxed ${
                formFeedbackType === "success"
                  ? "border-green-600/30 bg-green-50 text-green-800"
                  : "border-red-600/30 bg-red-50 text-red-700"
              }`}
            >
              {formFeedback}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={clearForm}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-border px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-secondary"
            >
              <RotateCcw size={17} />
              Limpiar formulario
            </button>

            <div className="group relative w-full sm:w-auto">
              <button
                type="submit"
                disabled={!noticeAccepted || !turnstileToken || isSubmitting}
                className="w-full rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary hover:cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
              >
                {isSubmitting
                  ? "Procesando contribución..."
                  : "Enviar contribución"}
              </button>

              {!isSubmitting && (!noticeAccepted || !turnstileToken) && (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full right-0 z-20 mb-2 hidden w-max max-w-[min(90vw,24rem)] items-center gap-2 rounded-md bg-gray-900 px-3 py-2 text-left text-xs font-medium text-white shadow-lg group-hover:flex"
                >
                  <span>
                    {!noticeAccepted
                      ? "Para habilitar el envío, aceptá los acuerdos de privacidad."
                      : "Completá la verificación de seguridad para habilitar el envío."}
                  </span>
                </div>
              )}
            </div>
          </div>

          {requiredFieldsCompleted && !noticeAccepted && (
            <p
              role="status"
              className="text-center text-sm font-medium text-red-600"
            >
              Para habilitar el envío, primero tenés que leer y aceptar el aviso
              de privacidad y sus condiciones.
            </p>
          )}

          <p className="text-center text-xs leading-relaxed text-foreground/50">
            Al enviar, tus datos y archivos se remitirán al museo para su
            evaluación. La recepción no implica autorización para publicar el
            material.
          </p>
        </section>
      </form>

      <PrivacyNoticeDialog
        key={resetVersion}
        open={privacyOpen}
        accepted={noticeAccepted}
        onClose={() => setPrivacyOpen(false)}
        onAccept={acceptNotice}
        onRevoke={revokeNoticeAcceptance}
      />
    </>
  );
}
