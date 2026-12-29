import "server-only";

import { Resend } from "resend";

import {
  CONTACT_METHODS,
  MEDIA_SUBMISSION_TYPES,
  type MediaSubmissionFormValues,
} from "@/lib/validations/media-submission";

export interface SubmissionEmailFile {
  originalName: string;
  size: number;
  downloadUrl: string;
}

interface SendSubmissionEmailInput {
  submissionId: string;
  data: MediaSubmissionFormValues;
  files: SubmissionEmailFile[];
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

function formatFileSize(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(0)} KB`
    : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function sendMediaSubmissionNotification({
  submissionId,
  data,
  files,
}: SendSubmissionEmailInput): Promise<string | null> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const recipients = process.env.MEDIA_SUBMISSIONS_TO?.split(",")
    .map((email) => email.trim())
    .filter(Boolean);

  if (!apiKey || !from || !recipients?.length) {
    throw new Error("La configuración de Resend está incompleta.");
  }

  const resend = new Resend(apiKey);

  const materialType =
    MEDIA_SUBMISSION_TYPES.find((item) => item.value === data.materialType)
      ?.label ?? "No especificado";

  const contactMethods = data.contactMethods
    .map(
      (method) => CONTACT_METHODS.find((item) => item.value === method)?.label,
    )
    .filter(Boolean)
    .join(", ");

  const receivedAt = new Date().toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
  });

  const safeTitle = data.title.replace(/[\r\n]+/g, " ").trim();

  const fileRows = files.length
    ? files
        .map(
          (file) => `
            <li style="margin-bottom:16px;">
              <strong>${escapeHtml(file.originalName)}</strong>
              <span style="color:#666;"> (${formatFileSize(file.size)})</span>
              <br />
              <a href="${escapeHtml(file.downloadUrl)}">
                Descargar archivo
              </a>
            </li>
          `,
        )
        .join("")
    : "<p>No se adjuntaron archivos.</p>";

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;color:#333;">
      <h1>Nueva contribución al Museo Tito Pomponi</h1>

      <p>Se recibió una nueva contribución mediante el formulario del sitio web.</p>

      <p>
        <strong>Identificador:</strong>
        ${escapeHtml(submissionId)}
      </p>

      <p>
        <strong>Fecha de recepción:</strong>
        ${escapeHtml(receivedAt)}
      </p>

      <hr />

      <h2>Datos del remitente</h2>

      <p><strong>Nombre:</strong> ${escapeHtml(data.fullName)}</p>
      <p><strong>Correo:</strong> ${escapeHtml(data.email)}</p>
      <p><strong>Celular:</strong> ${escapeHtml(data.phone || "No informado")}</p>

      <hr />

      <h2>Material compartido</h2>

      <p><strong>Título:</strong> ${escapeHtml(data.title)}</p>
      <p><strong>Tipo:</strong> ${escapeHtml(materialType)}</p>
      <p><strong>Descripción:</strong><br />${escapeHtml(data.description || "Sin descripción").replace(/\n/g, "<br />")}</p>
      <p><strong>Fecha o período:</strong> ${escapeHtml(data.dateOrPeriod || "No informado")}</p>
      <p><strong>Lugar:</strong> ${escapeHtml(data.location || "No informado")}</p>
      <p><strong>Comentarios:</strong><br />${escapeHtml(data.additionalComments || "Sin comentarios").replace(/\n/g, "<br />")}</p>

      <hr />

      <h2>Archivos recibidos</h2>
      <p>Los siguientes enlaces son privados y tienen una vigencia de siete días.</p>
      <ul>${fileRows}</ul>

      <hr />

      <h2>Solicitud de contacto</h2>

      <p>
        <strong>Solicitó contacto:</strong>
        ${data.contactRequested ? "Sí" : "No"}
      </p>

      <p>
        <strong>Medios seleccionados:</strong>
        ${escapeHtml(contactMethods || "No seleccionó medios")}
      </p>

      <hr />

      <h2>Declaraciones aceptadas</h2>

      <ul>
        <li>Mayoría de edad: ${data.adultConfirmed ? "Sí" : "No"}</li>
        <li>Derechos sobre el material: ${data.materialRightsConfirmed ? "Sí" : "No"}</li>
        <li>Aviso de privacidad: ${data.privacyAccepted ? "Sí" : "No"}</li>
      </ul>

      <p style="font-size:12px;color:#777;">
        Aviso de privacidad: versión provisional v1.
        Este correo es una notificación de recepción y no constituye
        una autorización para publicar el material.
      </p>
    </div>
  `;

  const text = [
    "NUEVA CONTRIBUCIÓN - MUSEO TITO POMPONI",
    "",
    `Identificador: ${submissionId}`,
    `Fecha: ${receivedAt}`,
    "",
    "REMITENTE",
    `Nombre: ${data.fullName}`,
    `Correo: ${data.email}`,
    `Celular: ${data.phone || "No informado"}`,
    "",
    "MATERIAL",
    `Título: ${data.title}`,
    `Tipo: ${materialType}`,
    `Descripción: ${data.description || "Sin descripción"}`,
    `Fecha o período: ${data.dateOrPeriod || "No informado"}`,
    `Lugar: ${data.location || "No informado"}`,
    `Comentarios: ${data.additionalComments || "Sin comentarios"}`,
    "",
    "ARCHIVOS",
    ...(files.length
      ? files.flatMap((file) => [
          `${file.originalName} (${formatFileSize(file.size)})`,
          file.downloadUrl,
          "",
        ])
      : ["No se adjuntaron archivos."]),
    "",
    `Solicitó contacto: ${data.contactRequested ? "Sí" : "No"}`,
    `Medios: ${contactMethods || "No seleccionó medios"}`,
    "",
    "DECLARACIONES",
    `Mayoría de edad: ${data.adultConfirmed ? "Sí" : "No"}`,
    `Derechos sobre el material: ${data.materialRightsConfirmed ? "Sí" : "No"}`,
    `Privacidad: ${data.privacyAccepted ? "Sí" : "No"}`,
  ].join("\n");

  const { data: emailData, error } = await resend.emails.send({
    from,
    to: recipients,
    replyTo: data.email,
    subject: `Nueva contribución al museo: ${safeTitle}`,
    html,
    text,
  });

  if (error) {
    throw new Error(`Resend rechazó el correo: ${error.message}`);
  }

  return emailData?.id ?? null;
}
