import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// -----------------------------------------------------------------------------
// Configuración
// -----------------------------------------------------------------------------

const UPLOAD_URL_EXPIRATION = 5 * 60; // 5 minutos
const DOWNLOAD_URL_EXPIRATION = 7 * 24 * 60 * 60; // 7 días

let r2Client: S3Client | null = null;

/**
 * Obtiene una variable de entorno obligatoria.
 * Nunca imprime su contenido ni lo expone al navegador.
 */
function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Falta configurar la variable de entorno ${name}.`);
  }

  return value;
}

/**
 * Valida la configuración y devuelve los datos necesarios
 * para establecer la conexión con Cloudflare R2.
 */
function getR2Config() {
  const accountId = getRequiredEnv("R2_ACCOUNT_ID");
  const accessKeyId = getRequiredEnv("R2_ACCESS_KEY_ID");
  const secretAccessKey = getRequiredEnv("R2_SECRET_ACCESS_KEY");
  const bucketName = getRequiredEnv("R2_BUCKET_NAME");
  const endpoint = getRequiredEnv("R2_ENDPOINT").replace(/\/+$/, "");

  const expectedEndpoint = `https://${accountId}.r2.cloudflarestorage.com`;

  if (endpoint !== expectedEndpoint) {
    throw new Error(
      "R2_ENDPOINT no coincide con el endpoint esperado de la cuenta Cloudflare.",
    );
  }

  return {
    endpoint,
    accessKeyId,
    secretAccessKey,
    bucketName,
  };
}

// -----------------------------------------------------------------------------
// Cliente S3
// -----------------------------------------------------------------------------

/**
 * Devuelve una instancia reutilizable del cliente S3.
 *
 * La inicialización es diferida: las variables de entorno solo se comprueban
 * cuando alguna operación necesita acceder a R2.
 */
export function getR2Client(): S3Client {
  if (r2Client) return r2Client;

  const config = getR2Config();

  r2Client = new S3Client({
    region: "auto",
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    maxAttempts: 2,
  });

  return r2Client;
}

/**
 * Devuelve el nombre del bucket configurado.
 */
export function getR2BucketName(): string {
  return getR2Config().bucketName;
}

// -----------------------------------------------------------------------------
// Validación de claves de objetos
// -----------------------------------------------------------------------------

/**
 * Comprueba que una clave sea una ruta de objeto válida.
 *
 * Las claves deben generarse en el servidor y nunca recibirse directamente
 * del visitante como una ruta de almacenamiento confiable.
 */
function validateObjectKey(key: string): void {
  if (
    typeof key !== "string" ||
    !key.trim() ||
    key.startsWith("/") ||
    key.includes("\\") ||
    key
      .split("/")
      .some((segment) => !segment || segment === "." || segment === "..")
  ) {
    throw new Error("La clave del objeto R2 no es válida.");
  }
}

// -----------------------------------------------------------------------------
// URLs firmadas de carga
// -----------------------------------------------------------------------------

export interface R2UploadUrl {
  url: string;
  method: "PUT";
  headers: {
    "Content-Type": string;
  };
  expiresIn: number;
}

/**
 * Genera una URL temporal para cargar un archivo directamente en R2.
 *
 * El Content-Type queda incluido en la firma. El navegador deberá enviar
 * exactamente el mismo valor en la solicitud PUT.
 */
export async function createR2UploadUrl(
  key: string,
  contentType: string,
): Promise<R2UploadUrl> {
  validateObjectKey(key);

  if (!contentType || !contentType.trim()) {
    throw new Error("El Content-Type del archivo es obligatorio.");
  }

  const config = getR2Config();

  const command = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: key,
    ContentType: contentType,
  });

  const url = await getSignedUrl(getR2Client(), command, {
    expiresIn: UPLOAD_URL_EXPIRATION,
  });

  return {
    url,
    method: "PUT",
    headers: {
      "Content-Type": contentType,
    },
    expiresIn: UPLOAD_URL_EXPIRATION,
  };
}

// -----------------------------------------------------------------------------
// URLs firmadas de descarga
// -----------------------------------------------------------------------------

/**
 * Genera una URL temporal para descargar un archivo privado.
 */
export async function createR2DownloadUrl(key: string): Promise<string> {
  validateObjectKey(key);

  const config = getR2Config();

  const command = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: key,
  });

  return getSignedUrl(getR2Client(), command, {
    expiresIn: DOWNLOAD_URL_EXPIRATION,
  });
}

// -----------------------------------------------------------------------------
// Verificación de objetos
// -----------------------------------------------------------------------------

export interface R2ObjectMetadata {
  size: number;
  contentType?: string;
  etag?: string;
}

/**
 * Consulta los metadatos de un objeto sin descargar su contenido.
 *
 * Se utilizará después de una carga para comprobar que el archivo existe
 * y verificar su tamaño y Content-Type.
 */
export async function getR2ObjectMetadata(
  key: string,
): Promise<R2ObjectMetadata> {
  validateObjectKey(key);

  const config = getR2Config();

  const response = await getR2Client().send(
    new HeadObjectCommand({
      Bucket: config.bucketName,
      Key: key,
    }),
  );

  return {
    size: response.ContentLength ?? 0,
    contentType: response.ContentType,
    etag: response.ETag,
  };
}

// -----------------------------------------------------------------------------
// Eliminación de objetos
// -----------------------------------------------------------------------------

/**
 * Elimina un objeto privado de R2.
 *
 * Se utilizará para limpiar cargas incompletas o rechazar archivos
 * que no superen las verificaciones posteriores.
 */
export async function deleteR2Object(key: string): Promise<void> {
  validateObjectKey(key);

  const config = getR2Config();

  await getR2Client().send(
    new DeleteObjectCommand({
      Bucket: config.bucketName,
      Key: key,
    }),
  );
}
