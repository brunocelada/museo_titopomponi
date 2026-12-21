#!/usr/bin/env node

/**
 * Sincronizador de contenidos del Museo Tito Pomponi.
 *
 * Responsabilidades:
 * 1. Leer los registros descriptivos de `content/`.
 * 2. Leer los manifiestos `publish.json` de `media-library/`.
 * 3. Validar los registros y los archivos seleccionados.
 * 4. Copiar exclusivamente los archivos enumerados en cada manifiesto a
 *    `public/media/`, conservando la misma estructura de carpetas.
 * 5. Generar los índices JSON que consume la aplicación Next.js.
 *
 * Importante:
 * - Nunca modifica, renombra ni elimina archivos de `media-library/`.
 * - Solo elimina archivos obsoletos de `public/media/` después de confirmación.
 * - Solo publica registros cuyo `publicationStatus` sea "published".
 * - Los archivos que no aparecen en `publish.json` no se copian.
 *
 * Uso:
 *   npm run content:sync
 *   npm run content:sync -- --dry-run
 *   node scripts/sync-content.mjs --help
 */

import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  rename,
  stat,
  unlink,
  utimes,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { createLogger, runWithLogging } from "./lib/logger.mjs";

// -----------------------------------------------------------------------------
// 1. Configuración general
// -----------------------------------------------------------------------------

const SCRIPT_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIRECTORY, "..");
const logger = createLogger("sync-content");

const PATHS = {
  content: path.join(PROJECT_ROOT, "content"),
  mediaLibrary: path.join(PROJECT_ROOT, "media-library"),
  publicMedia: path.join(PROJECT_ROOT, "public", "media"),
  generated: path.join(PROJECT_ROOT, "src", "data", "generated"),
};

/**
 * Relaciona cada entidad con su descriptor y JSON generado.
 * `mediaKey` permite que CollectionItem mantenga sus descriptores en
 * content/collection-items, mientras sus archivos originales viven en
 * media-library/collections con la misma ruta relativa.
 */
const CONTENT_TYPES = [
  {
    key: "events",
    mediaKey: "events",
    usesMedia: true,
    label: "eventos",
    descriptorFile: "event.json",
    generatedFile: "events.json",
  },
  {
    key: "exhibitions",
    mediaKey: "exhibitions",
    usesMedia: true,
    label: "exposiciones",
    descriptorFile: "exhibition.json",
    generatedFile: "exhibitions.json",
  },
  {
    key: "collections",
    mediaKey: null,
    usesMedia: false,
    label: "colecciones",
    descriptorFile: "collection.json",
    generatedFile: "collections.json",
  },
  {
    key: "collection-items",
    mediaKey: "collections",
    usesMedia: true,
    label: "elementos de colección",
    descriptorFile: "collection-item.json",
    generatedFile: "collection-items.json",
  },
];

const MEDIA_EXTENSIONS = {
  image: new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif"]),
  video: new Set([".mp4", ".webm", ".ogv", ".mov"]),
  audio: new Set([".mp3", ".wav", ".ogg", ".m4a", ".aac", ".flac"]),
  document: new Set([".pdf", ".doc", ".docx", ".odt", ".txt", ".rtf"]),
};

const ALL_ALLOWED_EXTENSIONS = new Set(
  Object.values(MEDIA_EXTENSIONS).flatMap((extensions) => [...extensions]),
);
const EVENT_WEEKDAYS = new Set([
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
]);

const args = new Set(process.argv.slice(2));
const isDryRun = args.has("--dry-run");
const showHelp = args.has("--help") || args.has("-h");
const rl = createInterface({ input, output });

// -----------------------------------------------------------------------------
// 2. Utilidades generales
// -----------------------------------------------------------------------------

/** Imprime la ayuda y termina sin modificar archivos. */
function printHelp() {
  console.log(`
Sincronizador de contenidos - Museo Tito Pomponi

Uso:
  npm run content:sync
  npm run content:sync -- --dry-run
  node scripts/sync-content.mjs --help

Opciones:
  --dry-run   Valida y muestra las operaciones sin copiar ni generar archivos.
  --help      Muestra esta ayuda.

El script permite cambiar publicationStatus, valida los manifiestos, copia
los archivos autorizados y actualiza los índices. También detecta recursos
obsoletos y pregunta antes de eliminar sus copias de public/media/.
`);
}

/** Convierte separadores del sistema operativo a separadores URL/JSON. */
function toPosixPath(filePath) {
  return filePath.split(path.sep).join("/");
}

/** Devuelve true si `candidate` está dentro de `parent` (o es el propio parent). */
function isPathInside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return (
    relative === "" ||
    (!relative.startsWith("..") && !path.isAbsolute(relative))
  );
}

/** Comprueba si una ruta existe sin convertir la ausencia en un error. */
async function pathExists(targetPath) {
  try {
    await lstat(targetPath);
    return true;
  } catch (error) {
    if (error && error.code === "ENOENT") return false;
    throw error;
  }
}

/**
 * Lee un JSON y devuelve su contenido. Los errores incluyen el nombre del
 * archivo para que sea más sencillo localizar y corregir el problema.
 */
async function readJsonFile(filePath) {
  let rawContent;

  try {
    rawContent = await readFile(filePath, "utf8");
  } catch (error) {
    throw new Error(
      `No se pudo leer ${toPosixPath(path.relative(PROJECT_ROOT, filePath))}: ${error.message}`,
    );
  }

  try {
    return JSON.parse(rawContent);
  } catch (error) {
    throw new Error(
      `JSON inválido en ${toPosixPath(path.relative(PROJECT_ROOT, filePath))}: ${error.message}`,
    );
  }
}

/**
 * Espera una cantidad determinada de milisegundos.
 */
function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/**
 * Intenta reemplazar un archivo varias veces cuando Windows o OneDrive
 * lo mantienen bloqueado temporalmente.
 */
async function renameWithRetry(sourcePath, destinationPath) {
  const maxAttempts = 6;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await rename(sourcePath, destinationPath);
      return;
    } catch (error) {
      const retryableErrors = ["EPERM", "EACCES", "EBUSY"];

      if (!retryableErrors.includes(error.code) || attempt === maxAttempts) {
        throw new Error(
          `No se pudo reemplazar ${toPosixPath(
            path.relative(PROJECT_ROOT, destinationPath),
          )}. Windows puede estar bloqueando el archivo. Código: ${error.code ?? "desconocido"}.`,
        );
      }

      console.log(
        `Archivo temporalmente bloqueado. Reintentando (${attempt}/${maxAttempts})...`,
      );

      await delay(500 * attempt);
    }
  }
}

/** Escribe JSON de forma temporal antes de reemplazar el archivo original. */
async function writeJsonFile(filePath, value) {
  await mkdir(path.dirname(filePath), { recursive: true });

  const temporaryPath = `${filePath}.tmp`;
  const json = `${JSON.stringify(value, null, 2)}\n`;

  await writeFile(temporaryPath, json, "utf8");
  await renameWithRetry(temporaryPath, filePath);
}

/**
 * Genera un identificador de archivo estable a partir de su ubicación.
 * No cambia entre sincronizaciones mientras no cambie el registro o el nombre
 * de archivo.
 */
function createStableMediaId(entityType, entityDirectory, filePath) {
  const stableKey = `${entityType}/${entityDirectory}/${filePath}`;
  const digest = createHash("sha256")
    .update(stableKey)
    .digest("hex")
    .slice(0, 16);
  return `med_${digest}`;
}

/** Codifica cada segmento de una URL sin codificar sus separadores `/`. */
function encodeUrlPath(relativePath) {
  return relativePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Devuelve la fecha local en formato YYYY-MM-DD. */
function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// -----------------------------------------------------------------------------
// 3. Recorrido de directorios y descubrimiento de registros
// -----------------------------------------------------------------------------

/**
 * Recorre un directorio buscando un archivo descriptor concreto, por ejemplo
 * `event.json`. Devuelve las carpetas que contienen ese archivo.
 *
 * No sigue enlaces simbólicos: evita que el recorrido salga accidentalmente
 * de las carpetas administradas por el proyecto.
 */
async function findDescriptorDirectories(rootDirectory, descriptorFile) {
  if (!(await pathExists(rootDirectory))) return [];

  const matches = [];

  async function walk(currentDirectory) {
    const entries = await readdir(currentDirectory, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name, "es"));

    const descriptor = entries.find(
      (entry) => entry.isFile() && entry.name === descriptorFile,
    );

    if (descriptor) matches.push(currentDirectory);

    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      await walk(path.join(currentDirectory, entry.name));
    }
  }

  await walk(rootDirectory);
  return matches;
}

/**
 * Lee todos los registros de una categoría y calcula la ruta relativa que
 * deberá repetirse debajo de media-library/<categoría>/.
 */
async function discoverRecords(config, errors) {
  const contentRoot = path.join(PATHS.content, config.key);
  const mediaRoot = config.mediaKey
    ? path.join(PATHS.mediaLibrary, config.mediaKey)
    : null;
  const directories = await findDescriptorDirectories(
    contentRoot,
    config.descriptorFile,
  );

  const records = [];

  for (const directory of directories) {
    const descriptorPath = path.join(directory, config.descriptorFile);
    const relativeDirectory = toPosixPath(
      path.relative(contentRoot, directory),
    );

    try {
      const data = await readJsonFile(descriptorPath);
      records.push({
        config,
        data,
        descriptorPath,
        contentDirectory: directory,
        relativeDirectory,
        mediaDirectory: mediaRoot
          ? path.join(mediaRoot, relativeDirectory)
          : null,
      });
    } catch (error) {
      errors.push(error.message);
    }
  }

  return records;
}

// -----------------------------------------------------------------------------
// 4. Validación de registros descriptivos
// -----------------------------------------------------------------------------

/** Comprueba que un valor sea un string no vacío. */
function requireString(value, fieldName, context, errors) {
  if (typeof value !== "string" || value.trim() === "") {
    errors.push(`${context}: '${fieldName}' debe ser un texto no vacío.`);
    return false;
  }
  return true;
}

/** Comprueba que una fecha tenga el formato YYYY-MM-DD y sea una fecha real. */
function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

/** Valida los campos comunes y los campos específicos de cada entidad. */
function validateRecord(record, errors) {
  const { config, data } = record;
  const context = toPosixPath(
    path.relative(PROJECT_ROOT, record.descriptorPath),
  );
  let valid = true;
  const isPublished = data?.publicationStatus === "published";

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    errors.push(`${context}: el contenido debe ser un objeto JSON.`);
    return false;
  }

  // Todo registro, incluso un borrador, necesita identidad y título.
  for (const field of ["id", "slug", "title", "publicationStatus"]) {
    if (!requireString(data[field], field, context, errors)) valid = false;
  }

  if (!["draft", "published"].includes(data.publicationStatus)) {
    errors.push(
      `${context}: publicationStatus debe ser 'draft' o 'published'.`,
    );
    valid = false;
  }

  // La descripción es opcional en Collection y obligatoria al publicar
  // eventos, exposiciones y elementos individuales.
  if (config.key === "collections") {
    if (
      data.description !== undefined &&
      typeof data.description !== "string"
    ) {
      errors.push(`${context}: 'description' debe ser un texto.`);
      valid = false;
    }
  } else if (typeof data.description !== "string") {
    errors.push(`${context}: 'description' debe ser un texto.`);
    valid = false;
  } else if (isPublished && data.description.trim() === "") {
    errors.push(
      `${context}: un registro publicado necesita una descripción no vacía.`,
    );
    valid = false;
  }

  if (config.key === "events") {
    if (isPublished && !isValidDateString(data.date)) {
      errors.push(
        `${context}: 'date' debe tener una fecha válida con formato YYYY-MM-DD.`,
      );
      valid = false;
    } else if (data.date !== undefined && !isValidDateString(data.date)) {
      errors.push(
        `${context}: 'date', si se proporciona, debe tener formato YYYY-MM-DD.`,
      );
      valid = false;
    }

    if (data.endDate !== undefined && !isValidDateString(data.endDate)) {
      errors.push(`${context}: 'endDate' debe tener formato YYYY-MM-DD.`);
      valid = false;
    }
    if (
      isValidDateString(data.date) &&
      isValidDateString(data.endDate) &&
      data.endDate < data.date
    ) {
      errors.push(`${context}: endDate no puede ser anterior a date.`);
      valid = false;
    }
    // Validación de actividades recurrentes.
    if (data.recurrence !== undefined) {
      const recurrence = data.recurrence;

      if (
        !recurrence ||
        typeof recurrence !== "object" ||
        Array.isArray(recurrence)
      ) {
        errors.push(`${context}: 'recurrence' debe ser un objeto.`);
        valid = false;
      } else {
        if (recurrence.frequency !== "weekly") {
          errors.push(`${context}: recurrence.frequency debe ser 'weekly'.`);
          valid = false;
        }

        // Una actividad recurrente necesita una fecha de inicio válida.
        if (!isValidDateString(data.date)) {
          errors.push(
            `${context}: un evento recurrente necesita una fecha 'date' válida.`,
          );
          valid = false;
        }

        if (
          !Array.isArray(recurrence.daysOfWeek) ||
          recurrence.daysOfWeek.length === 0
        ) {
          errors.push(
            `${context}: recurrence.daysOfWeek debe contener al menos un día.`,
          );
          valid = false;
        } else {
          const invalidDays = recurrence.daysOfWeek.filter(
            (day) => !EVENT_WEEKDAYS.has(day),
          );

          if (invalidDays.length > 0) {
            errors.push(
              `${context}: días no válidos en recurrence.daysOfWeek: ${invalidDays.join(", ")}.`,
            );
            valid = false;
          }

          if (
            new Set(recurrence.daysOfWeek).size !== recurrence.daysOfWeek.length
          ) {
            errors.push(
              `${context}: recurrence.daysOfWeek no debe contener días repetidos.`,
            );
            valid = false;
          }
        }

        if (recurrence.until !== undefined) {
          if (!isValidDateString(recurrence.until)) {
            errors.push(
              `${context}: recurrence.until debe tener formato YYYY-MM-DD.`,
            );
            valid = false;
          } else if (
            isValidDateString(data.date) &&
            recurrence.until < data.date
          ) {
            errors.push(
              `${context}: recurrence.until no puede ser anterior a date.`,
            );
            valid = false;
          }
        }

        // endDate se reserva para eventos puntuales de varios días.
        if (data.endDate !== undefined) {
          errors.push(
            `${context}: no combines 'endDate' con 'recurrence'. Para finalizar una actividad semanal utilizá 'recurrence.until'.`,
          );
          valid = false;
        }
      }
    }
    if (data.status !== undefined && data.status !== "cancelled") {
      errors.push(
        `${context}: no guardes 'upcoming' o 'past' en event.json; el sincronizador calcula ese estado. Solo se admite 'cancelled'.`,
      );
      valid = false;
    }
  }

  if (config.key === "exhibitions") {
    if (isPublished && !isValidDateString(data.startDate)) {
      errors.push(
        `${context}: 'startDate' debe tener una fecha válida con formato YYYY-MM-DD.`,
      );
      valid = false;
    } else if (
      data.startDate !== undefined &&
      !isValidDateString(data.startDate)
    ) {
      errors.push(
        `${context}: 'startDate', si se proporciona, debe tener formato YYYY-MM-DD.`,
      );
      valid = false;
    }

    if (data.endDate !== undefined && !isValidDateString(data.endDate)) {
      errors.push(`${context}: 'endDate' debe tener formato YYYY-MM-DD.`);
      valid = false;
    }
    if (
      isValidDateString(data.startDate) &&
      isValidDateString(data.endDate) &&
      data.endDate < data.startDate
    ) {
      errors.push(`${context}: endDate no puede ser anterior a startDate.`);
      valid = false;
    }
  }

  if (config.key === "collections") {
    if (!Array.isArray(data.itemIds)) {
      errors.push(`${context}: 'itemIds' debe ser un array de IDs.`);
      valid = false;
    } else {
      if (isPublished && data.itemIds.length === 0) {
        errors.push(
          `${context}: una colección publicada debe contener al menos un elemento.`,
        );
        valid = false;
      }
      if (
        data.itemIds.some(
          (itemId) => typeof itemId !== "string" || !itemId.trim(),
        )
      ) {
        errors.push(
          `${context}: todos los valores de 'itemIds' deben ser strings no vacíos.`,
        );
        valid = false;
      }
      if (new Set(data.itemIds).size !== data.itemIds.length) {
        errors.push(`${context}: 'itemIds' no debe contener IDs repetidos.`);
        valid = false;
      }
    }

    if (
      data.coverItemId !== undefined &&
      (typeof data.coverItemId !== "string" || !data.coverItemId.trim())
    ) {
      errors.push(`${context}: 'coverItemId' debe ser un ID válido.`);
      valid = false;
    }
    if (
      data.coverItemId !== undefined &&
      Array.isArray(data.itemIds) &&
      !data.itemIds.includes(data.coverItemId)
    ) {
      errors.push(
        `${context}: 'coverItemId' debe estar incluido en 'itemIds'.`,
      );
      valid = false;
    }
  }

  if (config.key === "collection-items") {
    const allowedTypes = [
      "artwork",
      "photograph",
      "video",
      "document",
      "audio",
      "object",
      "other",
    ];
    if (isPublished || data.type !== undefined) {
      if (!allowedTypes.includes(data.type)) {
        errors.push(
          `${context}: 'type' debe ser uno de: ${allowedTypes.join(", ")}.`,
        );
        valid = false;
      }
    }
    if (isPublished || data.category !== undefined) {
      if (!requireString(data.category, "category", context, errors))
        valid = false;
    }
    if (data.date !== undefined && !isValidDateString(data.date)) {
      errors.push(
        `${context}: 'date', si se proporciona, debe tener formato YYYY-MM-DD.`,
      );
      valid = false;
    }
  }

  return valid;
}

/** Detecta IDs y slugs repetidos para evitar referencias ambiguas. */
function validateUniqueIdentifiers(records, errors) {
  const ids = new Map();
  const slugs = new Map();

  for (const record of records) {
    const { data, config, descriptorPath } = record;
    if (!data || typeof data !== "object") continue;

    const context = toPosixPath(path.relative(PROJECT_ROOT, descriptorPath));

    if (typeof data.id === "string" && data.id.trim()) {
      if (ids.has(data.id)) {
        errors.push(
          `${context}: ID duplicado '${data.id}' (también aparece en ${ids.get(data.id)}).`,
        );
      } else {
        ids.set(data.id, context);
      }
    }

    const slugKey = `${config.key}:${data.slug}`;
    if (typeof data.slug === "string" && data.slug.trim()) {
      if (slugs.has(slugKey)) {
        errors.push(
          `${context}: slug duplicado '${data.slug}' en ${config.key} (también aparece en ${slugs.get(slugKey)}).`,
        );
      } else {
        slugs.set(slugKey, context);
      }
    }
  }
}

/** Verifica que las colecciones apunten a elementos individuales existentes. */
function validateCollectionReferences(records, errors) {
  const itemsById = new Map();

  for (const record of records) {
    if (record.config.key !== "collection-items") continue;
    if (typeof record.data?.id === "string")
      itemsById.set(record.data.id, record);
  }

  for (const record of records) {
    if (
      record.config.key !== "collections" ||
      !Array.isArray(record.data?.itemIds)
    )
      continue;
    const context = toPosixPath(
      path.relative(PROJECT_ROOT, record.descriptorPath),
    );

    for (const itemId of record.data.itemIds) {
      if (typeof itemId !== "string") continue;
      const itemRecord = itemsById.get(itemId);

      if (!itemRecord) {
        errors.push(
          `${context}: no existe un CollectionItem con ID '${itemId}'.`,
        );
        continue;
      }

      if (
        record.data.publicationStatus === "published" &&
        itemRecord.data.publicationStatus !== "published"
      ) {
        errors.push(
          `${context}: el elemento '${itemId}' está en borrador y no puede formar parte de una colección publicada.`,
        );
      }
    }
  }
}

// -----------------------------------------------------------------------------
// 5. Lectura y validación de publish.json
// -----------------------------------------------------------------------------

/**
 * Clasifica un archivo por su extensión. Devuelve null cuando la extensión no
 * está contemplada.
 */
function inferMediaType(filePath) {
  const extension = path.extname(filePath).toLowerCase();

  for (const [type, extensions] of Object.entries(MEDIA_EXTENSIONS)) {
    if (extensions.has(extension)) return type;
  }

  return null;
}

/**
 * Valida una ruta relativa incluida en publish.json.
 * Solo acepta separadores `/` y rechaza rutas absolutas o segmentos `..`.
 */
function validateManifestFilePath(filePath, context, errors) {
  if (typeof filePath !== "string" || filePath.trim() === "") {
    errors.push(`${context}: cada asset necesita una propiedad 'file' válida.`);
    return null;
  }

  if (filePath.includes("\\") || path.posix.isAbsolute(filePath)) {
    errors.push(
      `${context}: '${filePath}' debe ser una ruta relativa con separadores '/'.`,
    );
    return null;
  }

  const segments = filePath.split("/");
  if (
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    errors.push(
      `${context}: la ruta '${filePath}' contiene segmentos no permitidos.`,
    );
    return null;
  }

  return segments.join("/");
}

/**
 * Comprueba que la fuente exista, sea un archivo regular y no sea un enlace
 * simbólico. Los enlaces se rechazan para impedir que una ruta salga de
 * media-library/.
 */
async function validateSourceFile(
  mediaDirectory,
  relativeFile,
  context,
  errors,
) {
  const sourcePath = path.resolve(mediaDirectory, ...relativeFile.split("/"));

  if (!isPathInside(mediaDirectory, sourcePath)) {
    errors.push(
      `${context}: '${relativeFile}' intenta salir de la carpeta del registro.`,
    );
    return null;
  }

  try {
    const fileInfo = await lstat(sourcePath);

    if (fileInfo.isSymbolicLink() || !fileInfo.isFile()) {
      errors.push(
        `${context}: '${relativeFile}' debe ser un archivo normal, no un enlace o directorio.`,
      );
      return null;
    }

    return { sourcePath, fileInfo };
  } catch (error) {
    if (error && error.code === "ENOENT") {
      errors.push(`${context}: no se encontró el archivo '${relativeFile}'.`);
      return null;
    }

    errors.push(
      `${context}: no se pudo comprobar '${relativeFile}': ${error.message}`,
    );
    return null;
  }
}

/**
 * Lee publish.json y prepara los assets válidos. No realiza copias todavía:
 * primero se valida todo el proyecto para evitar una sincronización parcial.
 */
async function readPublishManifest(record, errors, warnings) {
  const manifestPath = path.join(record.mediaDirectory, "publish.json");
  const context = toPosixPath(path.relative(PROJECT_ROOT, manifestPath));

  if (!(await pathExists(record.mediaDirectory))) {
    warnings.push(
      `${context}: no existe la carpeta multimedia; el registro se generará sin archivos asociados.`,
    );
    return [];
  }

  if (!(await pathExists(manifestPath))) {
    warnings.push(
      `${context}: no existe publish.json; no se publicarán archivos multimedia para este registro.`,
    );
    return [];
  }

  let manifest;
  try {
    manifest = await readJsonFile(manifestPath);
  } catch (error) {
    errors.push(error.message);
    return [];
  }

  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    errors.push(`${context}: publish.json debe contener un objeto JSON.`);
    return [];
  }

  if (manifest.version !== 1) {
    errors.push(`${context}: la propiedad version de publish.json debe ser 1.`);
    return [];
  }

  if (!Array.isArray(manifest.assets)) {
    errors.push(`${context}: publish.json debe contener un array 'assets'.`);
    return [];
  }

  const seenFiles = new Set();
  const seenDestinations = new Set();
  let coverCount = 0;
  const validAssets = [];

  for (const [index, rawAsset] of manifest.assets.entries()) {
    const assetContext = `${context} → assets[${index}]`;

    if (!rawAsset || typeof rawAsset !== "object" || Array.isArray(rawAsset)) {
      errors.push(`${assetContext}: cada asset debe ser un objeto.`);
      continue;
    }

    const relativeFile = validateManifestFilePath(
      rawAsset.file,
      assetContext,
      errors,
    );
    if (!relativeFile) continue;

    if (seenFiles.has(relativeFile)) {
      errors.push(
        `${assetContext}: el archivo '${relativeFile}' está repetido en publish.json.`,
      );
      continue;
    }
    seenFiles.add(relativeFile);

    const extensionType = inferMediaType(relativeFile);
    if (!extensionType) {
      errors.push(
        `${assetContext}: extensión no admitida para '${relativeFile}'. Extensiones permitidas: ${[...ALL_ALLOWED_EXTENSIONS].join(", ")}.`,
      );
      continue;
    }

    const declaredType = rawAsset.type;
    if (declaredType !== undefined && declaredType !== extensionType) {
      errors.push(
        `${assetContext}: el tipo declarado '${declaredType}' no coincide con la extensión (detectado: '${extensionType}').`,
      );
      continue;
    }

    const role =
      rawAsset.role ??
      (relativeFile.startsWith("cover/") ? "cover" : undefined);
    if (role !== undefined && role !== "cover") {
      errors.push(
        `${assetContext}: el único role admitido por ahora es 'cover'.`,
      );
      continue;
    }

    if (role === "cover") {
      coverCount += 1;
      if (extensionType !== "image") {
        errors.push(`${assetContext}: un cover debe ser una imagen.`);
        continue;
      }
      if (coverCount > 1) {
        errors.push(
          `${assetContext}: solo puede haber un asset con role 'cover' por registro.`,
        );
        continue;
      }
    }

    if (extensionType === "image") {
      if (typeof rawAsset.alt !== "string" || rawAsset.alt.trim() === "") {
        errors.push(
          `${assetContext}: la imagen '${relativeFile}' necesita una descripción 'alt' no vacía.`,
        );
        continue;
      }
    }

    for (const optionalTextField of [
      "alt",
      "caption",
      "description",
      "poster",
      "fileName",
    ]) {
      if (
        rawAsset[optionalTextField] !== undefined &&
        typeof rawAsset[optionalTextField] !== "string"
      ) {
        errors.push(
          `${assetContext}: '${optionalTextField}' debe ser un texto.`,
        );
      }
    }

    // Compatibilidad con manifiestos anteriores: title pasa a caption.
    if (rawAsset.title !== undefined && typeof rawAsset.title !== "string") {
      errors.push(
        `${assetContext}: 'title' debe ser un texto si se proporciona.`,
      );
    }

    const source = await validateSourceFile(
      record.mediaDirectory,
      relativeFile,
      assetContext,
      errors,
    );
    if (!source) continue;

    const destinationRelative = path.posix.join(
      record.config.mediaKey,
      record.relativeDirectory,
      relativeFile,
    );

    if (seenDestinations.has(destinationRelative)) {
      errors.push(
        `${assetContext}: destino duplicado '${destinationRelative}'.`,
      );
      continue;
    }
    seenDestinations.add(destinationRelative);

    let posterRelative = null;
    if (rawAsset.poster !== undefined) {
      posterRelative = validateManifestFilePath(
        rawAsset.poster,
        assetContext,
        errors,
      );
      if (posterRelative) {
        if (inferMediaType(posterRelative) !== "image") {
          errors.push(`${assetContext}: poster debe apuntar a una imagen.`);
          posterRelative = null;
        } else {
          const posterSource = await validateSourceFile(
            record.mediaDirectory,
            posterRelative,
            assetContext,
            errors,
          );
          if (!posterSource) posterRelative = null;
        }
      }
    }

    validAssets.push({
      id: createStableMediaId(
        record.config.key,
        record.relativeDirectory,
        relativeFile,
      ),
      type: extensionType,
      file: relativeFile,
      sourcePath: source.sourcePath,
      sourceInfo: source.fileInfo,
      destinationRelative,
      url: `/media/${encodeUrlPath(destinationRelative)}`,
      role,
      alt: rawAsset.alt,
      caption: rawAsset.caption ?? rawAsset.title,
      description: rawAsset.description,
      fileName: rawAsset.fileName ?? path.posix.basename(relativeFile),
      posterRelative,
      posterUrl: posterRelative
        ? `/media/${encodeUrlPath(
            path.posix.join(
              record.config.mediaKey,
              record.relativeDirectory,
              posterRelative,
            ),
          )}`
        : undefined,
    });
  }

  return validAssets;
}

// -----------------------------------------------------------------------------
// 6. Creación de MediaAsset y enriquecimiento de registros
// -----------------------------------------------------------------------------

/** Convierte un asset validado al formato MediaAsset de src/types/media.ts. */
function toMediaAsset(asset) {
  const common = {
    id: asset.id,
    type: asset.type,
    src: asset.url,
    ...(asset.description ? { description: asset.description } : {}),
  };

  if (asset.type === "image") {
    return {
      ...common,
      alt: asset.alt,
      ...(asset.caption ? { caption: asset.caption } : {}),
    };
  }

  if (asset.type === "video") {
    return {
      ...common,
      ...(asset.posterUrl ? { poster: asset.posterUrl } : {}),
      ...(asset.caption ? { caption: asset.caption } : {}),
    };
  }

  if (asset.type === "audio") {
    return {
      ...common,
      ...(asset.caption ? { caption: asset.caption } : {}),
    };
  }

  return {
    ...common,
    fileName: asset.fileName,
    ...(asset.caption ? { caption: asset.caption } : {}),
  };
}

/** Calcula el estado temporal de un evento usando la fecha local del equipo. */
function calculateEventStatus(event, today) {
  if (event.status === "cancelled") return "cancelled";

  // Las actividades recurrentes permanecen vigentes hasta su fecha límite.
  if (event.recurrence) {
    const until = event.recurrence.until;

    if (until && today > until) return "past";

    return "upcoming";
  }

  // Eventos puntuales: date o endDate determinan cuándo terminan.
  const lastDay = event.endDate ?? event.date;

  return today > lastDay ? "past" : "upcoming";
}

/** Calcula si una exposición está próxima, vigente o finalizada. */
function calculateExhibitionStatus(exhibition, today) {
  if (today < exhibition.startDate) return "upcoming";
  if (exhibition.endDate && today > exhibition.endDate) return "past";
  return "current";
}

/**
 * Combina la información descriptiva del JSON con los archivos del manifiesto.
 * Los assets marcados como cover se asignan a coverImage en eventos y muestras.
 */
function buildGeneratedRecord(record, assets, today) {
  const { config, data } = record;
  const mediaAssets = assets.map(toMediaAsset);
  const coverAsset = assets.find((asset) => asset.role === "cover");

  if (config.key === "events") {
    const gallery = assets
      .filter((asset) => asset.role !== "cover")
      .map(toMediaAsset);

    return {
      ...data,
      ...(coverAsset ? { coverImage: toMediaAsset(coverAsset) } : {}),
      ...(gallery.length > 0 ? { media: gallery } : { media: [] }),
      status: calculateEventStatus(data, today),
    };
  }

  if (config.key === "exhibitions") {
    const gallery = assets
      .filter((asset) => asset.role !== "cover")
      .map(toMediaAsset);

    return {
      ...data,
      ...(coverAsset ? { coverImage: toMediaAsset(coverAsset) } : {}),
      ...(gallery.length > 0 ? { media: gallery } : { media: [] }),
      status: calculateExhibitionStatus(data, today),
    };
  }

  if (config.key === "collections") {
    // Collection agrupa IDs de CollectionItem y no posee archivos propios.
    return { ...data };
  }

  // Los archivos multimedia pertenecen a cada CollectionItem.
  return {
    ...data,
    media: mediaAssets,
  };
}

// -----------------------------------------------------------------------------
// 7. Copia segura e idempotente de archivos multimedia
// -----------------------------------------------------------------------------

/**
 * Copia un archivo solamente si el destino no existe o si tamaño/fecha de
 * modificación difieren. Después conserva la fecha de modificación del origen,
 * lo que permite reconocer archivos sin cambios en futuras sincronizaciones.
 */
async function copyAssetIfChanged(asset, destinationRoot) {
  const destinationPath = path.resolve(
    destinationRoot,
    ...asset.destinationRelative.split("/"),
  );

  if (!isPathInside(destinationRoot, destinationPath)) {
    throw new Error(
      `Destino fuera de public/media: ${asset.destinationRelative}`,
    );
  }

  const destinationDirectory = path.dirname(destinationPath);
  await mkdir(destinationDirectory, { recursive: true });

  let shouldCopy = true;

  try {
    const destinationInfo = await stat(destinationPath);
    const sourceInfo = await stat(asset.sourcePath);
    const sameSize = destinationInfo.size === sourceInfo.size;
    const sameModifiedTime =
      Math.abs(destinationInfo.mtimeMs - sourceInfo.mtimeMs) < 1000;
    shouldCopy = !(sameSize && sameModifiedTime);
  } catch (error) {
    if (!error || error.code !== "ENOENT") throw error;
  }

  if (!shouldCopy) return "unchanged";

  await copyFile(asset.sourcePath, destinationPath);
  const sourceInfo = await stat(asset.sourcePath);
  await utimes(destinationPath, sourceInfo.atime, sourceInfo.mtime);

  return "copied";
}

/**
 * Si un video declara un poster, lo copia también aunque no esté listado como
 * asset independiente. El poster sigue perteneciendo a la misma carpeta del
 * registro y se valida dentro del manifiesto.
 */
async function copyPosterIfNeeded(asset, record) {
  if (!asset.posterRelative || !asset.posterUrl) return null;

  const posterSourcePath = path.resolve(
    record.mediaDirectory,
    ...asset.posterRelative.split("/"),
  );

  const posterDestinationRelative = path.posix.join(
    record.config.mediaKey,
    record.relativeDirectory,
    asset.posterRelative,
  );

  const posterDestinationPath = path.resolve(
    PATHS.publicMedia,
    ...posterDestinationRelative.split("/"),
  );

  if (!isPathInside(record.mediaDirectory, posterSourcePath)) {
    throw new Error(
      `Poster fuera de la carpeta del registro: ${asset.posterRelative}`,
    );
  }
  if (!isPathInside(PATHS.publicMedia, posterDestinationPath)) {
    throw new Error(
      `Destino de poster fuera de public/media: ${posterDestinationRelative}`,
    );
  }

  await mkdir(path.dirname(posterDestinationPath), { recursive: true });

  const sourceInfo = await stat(posterSourcePath);
  let shouldCopy = true;

  try {
    const destinationInfo = await stat(posterDestinationPath);
    shouldCopy = !(
      destinationInfo.size === sourceInfo.size &&
      Math.abs(destinationInfo.mtimeMs - sourceInfo.mtimeMs) < 1000
    );
  } catch (error) {
    if (!error || error.code !== "ENOENT") throw error;
  }

  if (shouldCopy) {
    await copyFile(posterSourcePath, posterDestinationPath);
    await utimes(posterDestinationPath, sourceInfo.atime, sourceInfo.mtime);
  }

  return shouldCopy ? "copied" : "unchanged";
}

// -----------------------------------------------------------------------------
// 8. Preparación de la sincronización
// -----------------------------------------------------------------------------

/**
 * Valida todos los registros y construye un plan de salida en memoria.
 * No copia archivos ni escribe JSON: permite abortar antes de modificar el
 * proyecto si se detecta algún error en un registro publicado.
 */
async function prepareSyncPlan(errors, warnings) {
  const allRecords = [];

  for (const config of CONTENT_TYPES) {
    const records = await discoverRecords(config, errors);
    allRecords.push(...records);
  }

  validateUniqueIdentifiers(allRecords, errors);
  validateCollectionReferences(allRecords, errors);

  const today = getTodayLocalDate();
  const generated = {
    events: [],
    exhibitions: [],
    collections: [],
    "collection-items": [],
  };
  const copyTasks = [];

  for (const record of allRecords) {
    const recordIsValid = validateRecord(record, errors);
    if (!recordIsValid) continue;

    // Los borradores se conservan en content/, pero no se generan ni publican.
    if (record.data.publicationStatus === "draft") continue;

    const assets = record.config.usesMedia
      ? await readPublishManifest(record, errors, warnings)
      : [];
    if (errors.length > 0) continue;

    const generatedRecord = buildGeneratedRecord(record, assets, today);
    generated[record.config.key].push(generatedRecord);

    for (const asset of assets) {
      copyTasks.push({ asset, record });
    }
  }

  // Orden estable: eventos y exposiciones por fecha descendente; colecciones
  // por título. La presentación final también puede aplicar sus propios filtros.
  generated.events.sort((a, b) => b.date.localeCompare(a.date));
  generated.exhibitions.sort((a, b) => b.startDate.localeCompare(a.startDate));
  generated.collections.sort((a, b) =>
    String(a.title).localeCompare(String(b.title), "es", {
      sensitivity: "base",
    }),
  );
  generated["collection-items"].sort((a, b) =>
    String(a.title).localeCompare(String(b.title), "es", {
      sensitivity: "base",
    }),
  );

  return { generated, copyTasks, today, recordCount: allRecords.length };
}

// -----------------------------------------------------------------------------
// 9. Interacción: modificación de estados y reconciliación de medios
// -----------------------------------------------------------------------------

/** Pregunta y devuelve la respuesta escrita por el usuario. */
async function ask(question, defaultValue = "") {
  const suffix = defaultValue ? ` [${defaultValue}]` : "";
  return (await rl.question(`${question}${suffix}: `)).trim() || defaultValue;
}

/** Pregunta Sí/No. La respuesta predeterminada es No. */
async function askYesNo(question, defaultValue = false) {
  const defaultLabel = defaultValue ? "S/n" : "s/N";

  while (true) {
    const answer = (
      await ask(`${question} (${defaultLabel})`, defaultValue ? "s" : "n")
    )
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

    if (["s", "si", "y", "yes"].includes(answer)) return true;
    if (["n", "no"].includes(answer)) return false;
    console.log("Respuesta no válida. Escribí S o N.");
  }
}

/** Interpreta selecciones como "1,3,5-7", "all" o "todos". */
function parseNumberSelection(value, total) {
  const normalized = value.trim().toLowerCase();
  if (["all", "todos", "todo"].includes(normalized)) {
    return Array.from({ length: total }, (_, index) => index);
  }
  if (!normalized) return [];

  const selected = new Set();
  for (const part of normalized.split(",").map((item) => item.trim())) {
    if (/^\d+$/.test(part)) {
      const number = Number(part);
      if (number < 1 || number > total) {
        throw new Error(`El número ${number} está fuera del listado.`);
      }
      selected.add(number - 1);
      continue;
    }

    const range = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!range) throw new Error(`Selección no válida: '${part}'.`);

    const start = Number(range[1]);
    const end = Number(range[2]);
    if (start < 1 || end > total || start > end) {
      throw new Error(`El rango '${part}' no es válido.`);
    }
    for (let number = start; number <= end; number += 1) {
      selected.add(number - 1);
    }
  }

  return [...selected].sort((a, b) => a - b);
}

/** Permite cambiar publicationStatus en descriptores ya existentes. */
async function managePublicationStatuses() {
  if (isDryRun) {
    await logger.info("Cambio de estados omitido", { reason: "dry-run" });
    console.log(
      "Modo --dry-run: se omite la modificación de publicationStatus para no escribir en content/.",
    );
    return;
  }

  if (!input.isTTY || !output.isTTY) {
    await logger.info("Cambio de estados omitido", {
      reason: "non-interactive-input",
    });
    console.log(
      "Entrada no interactiva: se omite la modificación de publicationStatus.",
    );
    return;
  }

  console.log("\nAdministración del estado de publicación");
  const wantsChanges = await askYesNo(
    "¿Querés modificar publicationStatus de registros existentes?",
  );
  if (!wantsChanges) {
    await logger.info("El usuario decidió no modificar estados de publicación");
    return;
  }

  const selectableTypes = CONTENT_TYPES;

  let continueWithAnotherType = true;
  while (continueWithAnotherType) {
    console.log("\n¿Qué tipo de contenido querés modificar?");
    selectableTypes.forEach((config, index) => {
      console.log(`  ${index + 1}. ${config.label}`);
    });

    let typeIndex = -1;
    while (typeIndex < 0 || typeIndex >= selectableTypes.length) {
      const typeAnswer = await ask("Seleccioná el tipo (número)");
      typeIndex = Number(typeAnswer) - 1;
      if (
        !Number.isInteger(typeIndex) ||
        typeIndex < 0 ||
        typeIndex >= selectableTypes.length
      ) {
        typeIndex = -1;
        console.log("Tipo no válido. Elegí uno de los números del listado.");
      }
    }

    const config = selectableTypes[typeIndex];
    const discoveryErrors = [];
    const discoveredRecords = await discoverRecords(config, discoveryErrors);
    const records = discoveredRecords.filter(
      (record) =>
        record.data &&
        typeof record.data === "object" &&
        !Array.isArray(record.data),
    );

    if (discoveryErrors.length > 0) {
      console.log("No se pudieron leer algunos descriptores:");
      for (const error of discoveryErrors) console.log(`  - ${error}`);
    }
    if (records.length !== discoveredRecords.length) {
      console.log(
        "Se omitieron descriptores cuyo contenido no es un objeto JSON.",
      );
    }

    if (records.length === 0) {
      console.log(`No se encontraron registros válidos de ${config.label}.`);
    } else {
      console.log(
        `\n${config.label[0].toUpperCase()}${config.label.slice(1)} encontrados:`,
      );
      records.forEach((record, index) => {
        const status = ["draft", "published"].includes(
          record.data?.publicationStatus,
        )
          ? record.data.publicationStatus
          : `inválido: ${record.data?.publicationStatus ?? "sin definir"}`;
        const relativePath = toPosixPath(
          path.relative(PROJECT_ROOT, record.descriptorPath),
        );
        console.log(
          `  ${index + 1}. ${record.data?.title ?? "Sin título"} [${status}]`,
        );
        console.log(`     ${relativePath}`);
      });

      let selectedIndexes = [];
      while (true) {
        const selection = await ask(
          "¿Qué registros querés modificar? (ej. 1,3 o 2-4; all para todos; Enter para ninguno)",
        );
        try {
          selectedIndexes = parseNumberSelection(selection, records.length);
          break;
        } catch (error) {
          console.log(`Selección inválida: ${error.message}`);
        }
      }

      if (selectedIndexes.length === 0) {
        await logger.info(
          "No se seleccionaron registros para cambiar de estado",
          {
            category: config.key,
          },
        );
        console.log("No se seleccionaron registros.");
      } else {
        let nextStatus = "";
        while (!["draft", "published"].includes(nextStatus)) {
          nextStatus = (
            await ask("Nuevo estado (draft/published)")
          ).toLowerCase();
          if (!["draft", "published"].includes(nextStatus)) {
            console.log("Estado no válido. Escribí draft o published.");
          }
        }

        const selectedRecords = selectedIndexes.map((index) => records[index]);
        const recordsToUpdate = selectedRecords.filter(
          (record) => record.data?.publicationStatus !== nextStatus,
        );

        if (recordsToUpdate.length === 0) {
          await logger.info("Los registros ya tenían el estado solicitado", {
            category: config.key,
            status: nextStatus,
            selectedRecords: selectedRecords.length,
          });
          console.log(
            `Los registros seleccionados ya tienen el estado '${nextStatus}'.`,
          );
        } else {
          console.log(
            `\nSe actualizarán ${recordsToUpdate.length} descriptor(es):`,
          );
          for (const record of recordsToUpdate) {
            console.log(
              `  - ${toPosixPath(path.relative(PROJECT_ROOT, record.descriptorPath))}`,
            );
          }

          const confirmed = await askYesNo("¿Confirmás estos cambios?");
          if (confirmed) {
            for (const record of recordsToUpdate) {
              record.data.publicationStatus = nextStatus;
              await writeJsonFile(record.descriptorPath, record.data);
            }
            await logger.success("Estados de publicación actualizados", {
              category: config.key,
              newStatus: nextStatus,
              updatedRecords: recordsToUpdate.length,
              paths: recordsToUpdate
                .slice(0, 10)
                .map((record) =>
                  toPosixPath(
                    path.relative(PROJECT_ROOT, record.descriptorPath),
                  ),
                ),
            });
            console.log(
              `${recordsToUpdate.length} descriptor(es) actualizado(s).`,
            );
          } else {
            await logger.warn("Cambio de estados no confirmado", {
              category: config.key,
              requestedStatus: nextStatus,
              selectedRecords: selectedRecords.length,
            });
            console.log("No se modificaron los estados seleccionados.");
          }
        }
      }
    }

    continueWithAnotherType = await askYesNo(
      "¿Querés modificar otra categoría?",
    );
  }
}

/**
 * Extrae referencias /media/... de los campos src y poster de un JSON generado.
 * Devuelve rutas relativas decodificadas, por ejemplo events/2026/evento/images/1.jpg.
 */
function mediaRelativePathFromUrl(url) {
  if (typeof url !== "string" || !url.startsWith("/media/")) return null;

  try {
    const segments = url
      .slice("/media/".length)
      .split("/")
      .map(decodeURIComponent);
    if (
      segments.length === 0 ||
      segments.some(
        (segment) => !segment || segment === "." || segment === "..",
      )
    ) {
      return null;
    }
    return path.posix.join(...segments);
  } catch {
    return null;
  }
}

function collectGeneratedMediaReferences(value, references) {
  if (!value || typeof value !== "object") return;

  if (Array.isArray(value)) {
    for (const item of value) collectGeneratedMediaReferences(item, references);
    return;
  }

  for (const [key, child] of Object.entries(value)) {
    if (key === "src" || key === "poster") {
      const relativePath = mediaRelativePathFromUrl(child);
      if (relativePath) references.add(relativePath);
    }
    if (child && typeof child === "object") {
      collectGeneratedMediaReferences(child, references);
    }
  }
}

/** Lee los cuatro índices actuales; si falta alguno, no se usa como referencia histórica. */
async function loadExistingGeneratedReferences(warnings) {
  const generatedPaths = CONTENT_TYPES.map((config) => ({
    config,
    filePath: path.join(PATHS.generated, config.generatedFile),
  }));
  const existence = await Promise.all(
    generatedPaths.map(({ filePath }) => pathExists(filePath)),
  );

  if (existence.every((exists) => !exists)) return null;
  if (existence.some((exists) => !exists)) {
    warnings.push(
      "No se compararon recursos obsoletos: no están disponibles los cuatro índices generados anteriores.",
    );
    return null;
  }

  const references = new Set();
  try {
    for (const { config, filePath } of generatedPaths) {
      const data = await readJsonFile(filePath);
      if (!Array.isArray(data)) {
        throw new Error(`${config.generatedFile} no contiene un array JSON.`);
      }
      collectGeneratedMediaReferences(data, references);
    }
    return references;
  } catch (error) {
    warnings.push(
      `No se compararon recursos obsoletos porque los índices anteriores no se pudieron leer: ${error.message}`,
    );
    return null;
  }
}

/** Crea el conjunto de rutas multimedia que formarán parte de los nuevos índices. */
function collectPlannedMediaReferences(plan) {
  const references = new Set();

  for (const { asset, record } of plan.copyTasks) {
    references.add(asset.destinationRelative);

    if (asset.posterRelative && record.config.mediaKey) {
      references.add(
        path.posix.join(
          record.config.mediaKey,
          record.relativeDirectory,
          asset.posterRelative,
        ),
      );
    }
  }

  return references;
}

/**
 * Compara manifiestos actuales con índices anteriores y nuevos.
 * - En manifiestos pero no en los índices anteriores: advertencia.
 * - En índices anteriores pero no en el plan nuevo: candidato obsoleto.
 */
async function compareGeneratedMedia(plan, warnings) {
  const previousReferences = await loadExistingGeneratedReferences(warnings);
  if (!previousReferences) {
    return {
      missingFromPrevious: [],
      obsolete: [],
      comparisonAvailable: false,
    };
  }

  const plannedReferences = collectPlannedMediaReferences(plan);
  const missingFromPrevious = [...plannedReferences]
    .filter((file) => !previousReferences.has(file))
    .sort((a, b) => a.localeCompare(b, "es"));
  const obsolete = [...previousReferences]
    .filter((file) => !plannedReferences.has(file))
    .sort((a, b) => a.localeCompare(b, "es"));

  if (missingFromPrevious.length > 0) {
    warnings.push(
      `Hay ${missingFromPrevious.length} archivo(s) autorizado(s) actualmente por publish.json que todavía no aparecen en los índices generados anteriores y se incorporarán al regenerarlos:\n${missingFromPrevious.map((file) => `      - ${file}`).join("\n")}`,
    );
  }

  return { missingFromPrevious, obsolete, comparisonAvailable: true };
}

/** Muestra los candidatos obsoletos y solicita autorización para borrarlos. */
async function confirmObsoleteMediaRemoval(obsolete) {
  if (obsolete.length === 0) return false;

  console.log(
    `\nSe detectaron ${obsolete.length} archivo(s) que ya no están referenciados en el nuevo plan:`,
  );
  obsolete.forEach((file) => console.log(`  - ${file}`));

  if (isDryRun) {
    console.log(
      "Modo --dry-run: no se solicitará confirmación ni se eliminarán archivos.",
    );
    return false;
  }

  if (!input.isTTY || !output.isTTY) {
    console.log(
      "Entrada no interactiva: se conservarán las copias obsoletas de public/media/.",
    );
    return false;
  }

  return askYesNo(
    `¿Querés eliminar estas ${obsolete.length} copia(s) de public/media? Los índices nuevos dejarán de referenciarlas de todos modos`,
  );
}

/**
 * Comprueba cada directorio de la ruta con lstat para evitar seguir enlaces
 * simbólicos que pudieran salir de public/media/.
 */
async function inspectPublicMediaTarget(relativeFile) {
  let currentDirectory = PATHS.publicMedia;
  const segments = relativeFile.split("/");

  try {
    const rootInfo = await lstat(currentDirectory);
    if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory()) return "unsafe";
  } catch (error) {
    if (error?.code === "ENOENT") return "missing";
    throw error;
  }

  for (const segment of segments.slice(0, -1)) {
    currentDirectory = path.join(currentDirectory, segment);
    try {
      const directoryInfo = await lstat(currentDirectory);
      if (directoryInfo.isSymbolicLink() || !directoryInfo.isDirectory())
        return "unsafe";
    } catch (error) {
      if (error?.code === "ENOENT") return "missing";
      throw error;
    }
  }

  const destinationPath = path.join(currentDirectory, segments.at(-1));
  try {
    const fileInfo = await lstat(destinationPath);
    if (fileInfo.isSymbolicLink() || !fileInfo.isFile()) return "unsafe";
    return { status: "file", destinationPath };
  } catch (error) {
    if (error?.code === "ENOENT") return "missing";
    throw error;
  }
}

/** Elimina solo archivos regulares dentro de public/media y nunca sigue enlaces. */
async function removeObsoletePublicMediaFiles(relativeFiles, warnings) {
  let removedCount = 0;
  let missingCount = 0;

  for (const relativeFile of relativeFiles) {
    const destinationPath = path.resolve(
      PATHS.publicMedia,
      ...relativeFile.split("/"),
    );

    if (!isPathInside(PATHS.publicMedia, destinationPath)) {
      warnings.push(
        `No se eliminó '${relativeFile}': la ruta sale de public/media/.`,
      );
      continue;
    }

    try {
      const inspected = await inspectPublicMediaTarget(relativeFile);
      if (inspected === "missing") {
        missingCount += 1;
        continue;
      }
      if (inspected === "unsafe") {
        warnings.push(
          `No se eliminó '${relativeFile}': contiene un enlace simbólico o una ruta que no es un archivo/directorio regular.`,
        );
        continue;
      }

      await unlink(inspected.destinationPath);
      removedCount += 1;
    } catch (error) {
      warnings.push(`No se pudo eliminar '${relativeFile}': ${error.message}`);
    }
  }

  return { removedCount, missingCount };
}

// -----------------------------------------------------------------------------
// 10. Ejecución de la sincronización
// -----------------------------------------------------------------------------

/** Muestra los resultados de manera resumida en la terminal. */
function printSummary({
  generated,
  copyCount,
  unchangedCount,
  removedCount = 0,
  today,
  recordCount,
}) {
  console.log("\nResumen de sincronización");
  console.log("─────────────────────────");
  console.log(`Fecha utilizada para estados temporales: ${today}`);
  console.log(`Registros encontrados: ${recordCount}`);
  console.log(`Eventos publicados: ${generated.events.length}`);
  console.log(`Exposiciones publicadas: ${generated.exhibitions.length}`);
  console.log(`Colecciones publicadas: ${generated.collections.length}`);
  console.log(
    `Elementos de colección publicados: ${generated["collection-items"].length}`,
  );
  console.log(`Archivos copiados: ${copyCount}`);
  console.log(`Archivos sin cambios: ${unchangedCount}`);
  console.log(`Copias obsoletas eliminadas: ${removedCount}`);
}

/**
 * Función principal. Coordina descubrimiento, validación, copia de medios y
 * generación de índices. Mantiene la fase de validación separada de las
 * operaciones que escriben archivos.
 */
async function main() {
  try {
    if (showHelp) {
      printHelp();
      return;
    }

    const errors = [];
    const warnings = [];

    console.log("Museo Tito Pomponi - sincronización de contenidos");
    console.log(
      isDryRun ? "Modo: simulación (--dry-run)\n" : "Modo: escritura\n",
    );
    await logger.info("Modo de sincronización", {
      mode: isDryRun ? "dry-run" : "write",
    });

    // Los cambios de estado se realizan antes de construir el nuevo plan.
    await managePublicationStatuses();

    const plan = await prepareSyncPlan(errors, warnings);

    if (errors.length > 0) {
      await logger.error(
        "Sincronización detenida por errores de validación",
        new Error(`${errors.length} error(es) de validación`),
        { errorCount: errors.length, errors: errors.slice(0, 8) },
      );
      console.error(
        "\nSe encontraron errores. No se copiaron archivos ni se actualizaron los índices:",
      );
      for (const error of errors) console.error(`  ✖ ${error}`);
      if (warnings.length > 0) {
        console.log("\nAvisos:");
        for (const warning of warnings) console.log(`  - ${warning}`);
      }
      process.exitCode = 1;
      return;
    }

    // Compara el nuevo plan con los índices existentes antes de sobrescribirlos.
    const comparison = await compareGeneratedMedia(plan, warnings);
    const userConfirmedDeletion = await confirmObsoleteMediaRemoval(
      comparison.obsolete,
    );

    await logger.info("Plan de sincronización preparado", {
      recordCount: plan.recordCount,
      filesToCopy: plan.copyTasks.length,
      obsoleteCopies: comparison.obsolete.length,
      obsoleteDeletionConfirmed: userConfirmedDeletion,
      warnings: warnings.length,
      warningSamples: warnings.slice(0, 5),
      isDryRun,
    });

    if (isDryRun) {
      if (warnings.length > 0) {
        console.log("Avisos:");
        for (const warning of warnings) console.log(`  - ${warning}`);
      }

      console.log("\nArchivos que se copiarían:");
      if (plan.copyTasks.length === 0) console.log("  (ninguno)");
      for (const { asset } of plan.copyTasks) {
        console.log(`  - ${asset.destinationRelative}`);
      }

      console.log("\nÍndices que se generarían:");
      for (const config of CONTENT_TYPES) {
        console.log(`  - src/data/generated/${config.generatedFile}`);
      }

      printSummary({
        generated: plan.generated,
        copyCount: plan.copyTasks.length,
        unchangedCount: 0,
        removedCount: 0,
        today: plan.today,
        recordCount: plan.recordCount,
      });
      await logger.success("Simulación de sincronización finalizada", {
        recordCount: plan.recordCount,
        filesToValidate: plan.copyTasks.length,
        warnings: warnings.length,
        warningSamples: warnings.slice(0, 5),
      });
      console.log("\nSimulación finalizada. No se modificó ningún archivo.");
      return;
    }

    let copyCount = 0;
    let unchangedCount = 0;

    // Copia los assets y los posters asociados antes de retirar archivos antiguos.
    for (const { asset, record } of plan.copyTasks) {
      const result = await copyAssetIfChanged(asset, PATHS.publicMedia);
      if (result === "copied") copyCount += 1;
      else unchangedCount += 1;

      if (asset.posterRelative) {
        const posterResult = await copyPosterIfNeeded(asset, record);
        if (posterResult === "copied") copyCount += 1;
        else if (posterResult === "unchanged") unchangedCount += 1;
      }
    }

    // Regenera los cuatro índices. Las referencias obsoletas desaparecen aquí,
    // independientemente de que el usuario autorice o no borrar las copias físicas.
    for (const config of CONTENT_TYPES) {
      const outputPath = path.join(PATHS.generated, config.generatedFile);
      await writeJsonFile(outputPath, plan.generated[config.key]);
    }

    let removedCount = 0;
    if (userConfirmedDeletion) {
      const removal = await removeObsoletePublicMediaFiles(
        comparison.obsolete,
        warnings,
      );
      removedCount = removal.removedCount;
      if (removal.missingCount > 0) {
        console.log(
          `${removal.missingCount} copia(s) obsoleta(s) ya no existían en public/media/.`,
        );
      }
    } else if (comparison.obsolete.length > 0) {
      console.log(
        "Las referencias obsoletas se quitaron de los nuevos índices; las copias físicas se conservaron en public/media/.",
      );
    }

    printSummary({
      generated: plan.generated,
      copyCount,
      unchangedCount,
      removedCount,
      today: plan.today,
      recordCount: plan.recordCount,
    });

    await logger.success("Sincronización completada", {
      recordCount: plan.recordCount,
      copiedFiles: copyCount,
      unchangedFiles: unchangedCount,
      removedObsoleteFiles: removedCount,
      obsoleteFilesDetected: comparison.obsolete.length,
      warnings: warnings.length,
      warningSamples: warnings.slice(0, 5),
    });

    if (warnings.length > 0) {
      console.log("\nAvisos adicionales:");
      for (const warning of warnings) console.log(`  - ${warning}`);
    }

    console.log("\nSincronización finalizada correctamente.");
  } finally {
    rl.close();
  }
}

// -----------------------------------------------------------------------------
// 11. Arranque y manejo de errores inesperados
// -----------------------------------------------------------------------------

runWithLogging(logger, main).catch((error) => {
  console.error("\nError inesperado durante la sincronización:");
  console.error(error);
  process.exitCode = 1;
});
