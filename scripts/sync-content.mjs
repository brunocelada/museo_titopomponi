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
 * - Nunca elimina archivos de `public/media/` automáticamente.
 * - Solo publica registros cuyo `publicationStatus` sea "published".
 * - Los archivos que no aparecen en `publish.json` no se copian.
 *
 * Uso:
 *   npm run content:sync
 *   npm run content:sync -- --dry-run
 *   node scripts/sync-content.mjs --help
 *
 * CAMBIOS
 *
 * - Ver qué voy a hacer para los archivos que ya no figuran en
 * public.json, para ver si se pueden eliminar automáticamente o no.
 * Se puede añadir la opción.
 */

import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  rename,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

// -----------------------------------------------------------------------------
// 1. Configuración general
// -----------------------------------------------------------------------------

const SCRIPT_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIRECTORY, "..");

const PATHS = {
  content: path.join(PROJECT_ROOT, "content"),
  mediaLibrary: path.join(PROJECT_ROOT, "media-library"),
  publicMedia: path.join(PROJECT_ROOT, "public", "media"),
  generated: path.join(PROJECT_ROOT, "src", "data", "generated"),
};

/**
 * Relaciona cada tipo de contenido con sus nombres de archivo y directorios.
 * La estructura relativa debajo de `content/<tipo>` debe coincidir con la de
 * `media-library/<tipo>`.
 */
const CONTENT_TYPES = [
  {
    key: "events",
    label: "eventos",
    descriptorFile: "event.json",
    generatedFile: "events.json",
  },
  {
    key: "exhibitions",
    label: "exposiciones",
    descriptorFile: "exhibition.json",
    generatedFile: "exhibitions.json",
  },
  {
    key: "collections",
    label: "colecciones",
    descriptorFile: "collection.json",
    generatedFile: "collections.json",
    usesMedia: false,
  },
  {
    key: "collection-items",
    label: "elementos de colección",
    descriptorFile: "collection-item.json",
    generatedFile: "collection-items.json",
    usesMedia: true,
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

const args = new Set(process.argv.slice(2));
const isDryRun = args.has("--dry-run");
const showHelp = args.has("--help") || args.has("-h");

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

El script lee content/ y media-library/, copia los archivos enumerados en
publish.json a public/media/ y genera los índices en src/data/generated/.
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

/** Escribe JSON con formato legible y salto de línea final. */
async function writeJsonFile(filePath, value) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp`;
  const json = `${JSON.stringify(value, null, 2)}\n`;

  await writeFile(temporaryPath, json, "utf8");
  await rename(temporaryPath, filePath);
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
  const mediaRoot = path.join(PATHS.mediaLibrary, config.key);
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
        mediaDirectory: path.join(mediaRoot, relativeDirectory),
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

  // La descripción es obligatoria para eventos, exposiciones y elementos.
  // En Collection es opcional.
  if (config.key === "collections") {
    if (
      data.description !== undefined &&
      typeof data.description !== "string"
    ) {
      errors.push(`${context}: 'description' debe ser un texto.`);
      valid = false;
    }
  } else {
    if (typeof data.description !== "string") {
      errors.push(`${context}: 'description' debe ser un texto.`);
      valid = false;
    } else if (isPublished && data.description.trim() === "") {
      errors.push(
        `${context}: un registro publicado necesita una descripción no vacía.`,
      );
      valid = false;
    }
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
          (itemId) => typeof itemId !== "string" || itemId.trim() === "",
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
      (typeof data.coverItemId !== "string" || data.coverItemId.trim() === "")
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
        `${context}: 'coverItemId' debe corresponder a uno de los IDs de 'itemIds'.`,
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
          `${context}: 'type' debe ser uno de los siguientes valores: ${allowedTypes.join(", ")}.`,
        );
        valid = false;
      }
    }

    if (isPublished || data.category !== undefined) {
      if (!requireString(data.category, "category", context, errors)) {
        valid = false;
      }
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

/**
 * Comprueba que las referencias de cada Collection apunten a CollectionItems
 * existentes y publicados cuando la colección también está publicada.
 */
function validateCollectionReferences(records, errors) {
  const itemsById = new Map();

  for (const record of records) {
    if (record.config.key !== "collection-items") continue;

    if (typeof record.data?.id === "string") {
      itemsById.set(record.data.id, record);
    }
  }

  for (const record of records) {
    if (record.config.key !== "collections") continue;
    if (!Array.isArray(record.data?.itemIds)) continue;

    const context = toPosixPath(
      path.relative(PROJECT_ROOT, record.descriptorPath),
    );

    for (const itemId of record.data.itemIds) {
      if (typeof itemId !== "string") continue;

      const itemRecord = itemsById.get(itemId);

      if (!itemRecord) {
        errors.push(
          `${context}: itemIds contiene '${itemId}', pero no existe un CollectionItem con ese ID.`,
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
    if (rawAsset.title !== undefined) {
      errors.push(
        `${assetContext}: 'title' ya no se utiliza en los medios; usá 'caption'.`,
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
      record.config.key,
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
      caption: rawAsset.caption,
      description: rawAsset.description,
      fileName: path.posix.basename(relativeFile),
      posterRelative,
      posterUrl: posterRelative
        ? `/media/${encodeUrlPath(
            path.posix.join(
              record.config.key,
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

  // Si no hay endDate, date funciona como el último día del evento.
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
    // Una colección contiene referencias a CollectionItem, pero no archivos propios.
    return {
      ...data,
    };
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
    record.config.key,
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

    const assets =
      record.config.usesMedia === false
        ? []
        : await readPublishManifest(record, errors, warnings);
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
// 9. Ejecución de la sincronización
// -----------------------------------------------------------------------------

/** Muestra los resultados de manera resumida en la terminal. */
function printSummary({
  generated,
  copyCount,
  unchangedCount,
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
}

/**
 * Función principal. Coordina descubrimiento, validación, copia de medios y
 * generación de índices. Mantiene la fase de validación separada de las
 * operaciones que escriben archivos.
 */
async function main() {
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

  const plan = await prepareSyncPlan(errors, warnings);

  if (warnings.length > 0) {
    console.log("Avisos:");
    for (const warning of warnings) console.log(`  - ${warning}`);
  }

  if (errors.length > 0) {
    console.error(
      "\nSe encontraron errores. No se copiaron archivos ni se actualizaron los índices:",
    );
    for (const error of errors) console.error(`  ✖ ${error}`);
    process.exitCode = 1;
    return;
  }

  if (isDryRun) {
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
      today: plan.today,
      recordCount: plan.recordCount,
    });
    console.log("\nSimulación finalizada. No se modificó ningún archivo.");
    return;
  }

  let copyCount = 0;
  let unchangedCount = 0;

  // Copia los assets y los posters asociados, sin tocar los archivos fuente.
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

  // Genera los índices que importarán los módulos de src/data/.
  for (const config of CONTENT_TYPES) {
    const outputPath = path.join(PATHS.generated, config.generatedFile);
    await writeJsonFile(outputPath, plan.generated[config.key]);
  }

  printSummary({
    generated: plan.generated,
    copyCount,
    unchangedCount,
    today: plan.today,
    recordCount: plan.recordCount,
  });

  if (warnings.length > 0) {
    console.log("\nAvisos adicionales:");
    for (const warning of warnings) console.log(`  - ${warning}`);
  }

  console.log("\nSincronización finalizada correctamente.");
  console.log(
    "Nota: los archivos que ya no figuran en publish.json no se eliminan de public/media/ automáticamente.",
  );
}

// -----------------------------------------------------------------------------
// 10. Arranque y manejo de errores inesperados
// -----------------------------------------------------------------------------

main().catch((error) => {
  console.error("\nError inesperado durante la sincronización:");
  console.error(error);
  process.exitCode = 1;
});
