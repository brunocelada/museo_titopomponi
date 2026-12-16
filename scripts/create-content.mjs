#!/usr/bin/env node

/**
 * Creador interactivo de contenidos para el Museo Tito Pomponi.
 *
 * Crea el descriptor (event.json, exhibition.json o collection.json) y el
 * manifiesto publish.json. También permite explorar los archivos existentes
 * en la carpeta multimedia y seleccionar cuáles se incluirán en publish.json.
 *
 * Este script NO copia, modifica, renombra ni elimina archivos multimedia.
 * La publicación física se realiza exclusivamente con sync-content.mjs.
 *
 * Ejemplos:
 *   node scripts/create-content.mjs --type event
 *   node scripts/create-content.mjs --type event --title "Navidad en el Museo" --date 2026-12-08
 *   node scripts/create-content.mjs --type exhibition
 *   node scripts/create-content.mjs --type collection
 *   node scripts/create-content.mjs --help
 *
 * Para adoptar una carpeta multimedia que ya existe, usar --folder con la ruta
 * relativa debajo de media-library/<tipo>, por ejemplo:
 *   --folder 2026/2026-12-08-navidad-en-el-museo
 *
 * CAMBIOS PARA HACERLE
 * -Relegar el trabajo de completar metadata al otro script, y ejecutarlo
 * cuando este finaliza.
 *
 * -Cuando se completa metadata, primero seleccionar aquellos archivos que
 * tienen alt, nombre o propiedades distintas. El resto, se puede colocar algo
 * predeterminado y lo mismo para todos los archivos automáticamente.
 *
 * -El alt de todos los archivos sí se completa automáticamente si no se completa.
 * "imagen del evento", "video del evento", "imagen de la colección", etc.
 *
 * -La lista de archivos la toma a partir de un .txt que tiene el nombre de los archivos a copiar.
 * No más el generar a partir de escribir manualmente la lista.
 *
 * -Preguntar si se va a cambiar el estado de "publicationStatus" a "published".
 *
 * -Los nombres de las subcarpetas en content/ se generan automáticamente también, a
 * partir de los nombres de las subcarpetas de media-library/
 */

import { randomUUID } from "node:crypto";
import { mkdir, lstat, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

// -----------------------------------------------------------------------------
// 1. Configuración del proyecto y formatos admitidos
// -----------------------------------------------------------------------------

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, "..");

const ROOTS = {
  content: path.join(PROJECT_ROOT, "content"),
  media: path.join(PROJECT_ROOT, "media-library"),
};

const MEDIA_FOLDERS = ["cover", "images", "videos", "audio", "documents"];

const MEDIA_EXTENSIONS = {
  image: new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif"]),
  video: new Set([".mp4", ".webm", ".ogv", ".mov"]),
  audio: new Set([".mp3", ".wav", ".ogg", ".m4a", ".aac", ".flac"]),
  document: new Set([".pdf", ".doc", ".docx", ".odt", ".txt", ".rtf"]),
};

const CONTENT_CONFIG = {
  event: {
    label: "Evento",
    plural: "events",
    descriptor: "event.json",
    idPrefix: "evt",
  },
  exhibition: {
    label: "Exposición",
    plural: "exhibitions",
    descriptor: "exhibition.json",
    idPrefix: "exh",
  },
  collection: {
    label: "Elemento de colección",
    plural: "collections",
    descriptor: "collection.json",
    idPrefix: "col",
  },
};

const COLLECTION_ITEM_TYPES = [
  "artwork",
  "photograph",
  "video",
  "document",
  "audio",
  "object",
  "other",
];

// -----------------------------------------------------------------------------
// 2. Argumentos de línea de comandos
// -----------------------------------------------------------------------------

/** Convierte los argumentos --name value en un objeto sencillo. */
function parseArguments(argv) {
  const options = {};

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!argument.startsWith("--")) continue;

    const key = argument.slice(2);
    const next = argv[index + 1];

    if (next && !next.startsWith("--")) {
      options[key] = next;
      index += 1;
    } else {
      options[key] = true;
    }
  }

  return options;
}

const options = parseArguments(process.argv.slice(2));

function printHelp() {
  console.log(`
Creador de contenidos - Museo Tito Pomponi

Uso:
  node scripts/create-content.mjs --type event
  node scripts/create-content.mjs --type event --title "Navidad en el Museo" --date 2026-12-08
  node scripts/create-content.mjs --type exhibition
  node scripts/create-content.mjs --type collection

Opciones:
  --type       event | exhibition | collection
  --title      Título del contenido
  --date       Fecha del evento (YYYY-MM-DD)
  --start-date Fecha inicial de una exposición (YYYY-MM-DD)
  --end-date   Fecha final opcional (YYYY-MM-DD)
  --folder     Ruta relativa personalizada debajo de media-library/<tipo>
  --code       Código institucional o de inventario
  --category   Categoría de un elemento de colección
  --item-type  Tipo de elemento: ${COLLECTION_ITEM_TYPES.join(", ")}
  --help       Muestra esta ayuda

El script crea los archivos JSON y selecciona medios. No copia ni publica archivos.
`);
}

if (options.help) {
  printHelp();
  process.exit(0);
}

// -----------------------------------------------------------------------------
// 3. Utilidades de entrada y validación
// -----------------------------------------------------------------------------

const rl = createInterface({ input, output });

/** Hace una pregunta y permite utilizar un valor predeterminado. */
async function ask(question, defaultValue = "") {
  const suffix = defaultValue ? ` [${defaultValue}]` : "";
  const answer = (await rl.question(`${question}${suffix}: `)).trim();
  return answer || defaultValue;
}

/** Solicita un campo obligatorio hasta recibir un valor no vacío. */
async function askRequired(question, defaultValue = "") {
  while (true) {
    const answer = await ask(question, defaultValue);
    if (answer.trim()) return answer.trim();
    console.log("Este campo es obligatorio.");
  }
}

/** Comprueba fechas reales en formato YYYY-MM-DD. */
function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/** Solicita una fecha válida; permite dejarla vacía si el campo es opcional. */
async function askDate(question, defaultValue = "", optional = false) {
  while (true) {
    const answer = await ask(question, defaultValue);
    if (optional && !answer) return undefined;
    if (isValidDate(answer)) return answer;
    console.log("Usá una fecha real con formato YYYY-MM-DD.");
  }
}

/** Convierte un título en un slug sin tildes, espacios ni caracteres especiales. */
function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Normaliza una ruta relativa y rechaza rutas que puedan salir del directorio. */
function validateRelativeFolder(folder) {
  if (typeof folder !== "string" || !folder.trim()) {
    throw new Error("La ruta de carpeta no puede estar vacía.");
  }

  const normalized = folder.replaceAll("\\", "/");
  if (normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized)) {
    throw new Error("La ruta debe ser relativa.");
  }

  const segments = normalized.split("/");
  if (
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    throw new Error("La ruta contiene segmentos no permitidos.");
  }

  return segments.join(path.sep);
}

/** Devuelve el tipo de medio a partir de su extensión. */
function inferMediaType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  for (const [type, extensions] of Object.entries(MEDIA_EXTENSIONS)) {
    if (extensions.has(extension)) return type;
  }
  return null;
}

/** Convierte rutas del sistema a rutas relativas portables con '/'. */
function toPosixPath(value) {
  return value.split(path.sep).join("/");
}

// -----------------------------------------------------------------------------
// 4. Selección del tipo y recopilación de datos descriptivos
// -----------------------------------------------------------------------------

/** Presenta el menú de tipos cuando no se indicó --type. */
async function chooseContentType() {
  while (true) {
    console.log("\n¿Qué tipo de contenido querés crear?");
    console.log("  1. Evento");
    console.log("  2. Exposición");
    console.log("  3. Elemento de colección");
    const answer = await ask("Seleccioná 1, 2 o 3");
    const selected = { 1: "event", 2: "exhibition", 3: "collection" }[answer];
    if (selected) return selected;
    console.log("Opción no válida.");
  }
}

/** Obtiene y valida los datos básicos según el tipo de contenido. */
async function collectRecordData(type) {
  const config = CONTENT_CONFIG[type];
  const title = await askRequired("Título", options.title || "");
  const description = await ask("Descripción", "");
  const id = `${config.idPrefix}_${randomUUID()}`;
  const data = {
    id,
    slug: slugify(title),
    title,
    description,
    publicationStatus: "draft",
  };

  if (type === "event") {
    const date = options.date
      ? await askDate("Fecha del evento", options.date)
      : await askDate("Fecha del evento (YYYY-MM-DD)");
    const endDate = options["end-date"]
      ? await askDate("Fecha de finalización", options["end-date"])
      : await askDate(
          "Fecha de finalización (opcional, Enter para omitir)",
          "",
          true,
        );
    const location = await ask("Ubicación", "Museo Tito Pomponi");

    data.date = date;
    if (endDate) data.endDate = endDate;
    if (location) data.location = location;
    if (options.code) data.code = options.code;
  }

  if (type === "exhibition") {
    const startDate = options["start-date"]
      ? await askDate("Fecha de inicio", options["start-date"])
      : await askDate("Fecha de inicio (YYYY-MM-DD)");
    const endDate = options["end-date"]
      ? await askDate("Fecha de finalización", options["end-date"])
      : await askDate(
          "Fecha de finalización (opcional, Enter para omitir)",
          "",
          true,
        );
    const location = await ask("Ubicación", "Museo Tito Pomponi");

    data.startDate = startDate;
    if (endDate) data.endDate = endDate;
    if (location) data.location = location;
    if (options.code) data.code = options.code;
  }

  if (type === "collection") {
    let itemType = options["item-type"];
    if (!COLLECTION_ITEM_TYPES.includes(itemType)) {
      console.log(`\nTipos disponibles: ${COLLECTION_ITEM_TYPES.join(", ")}`);
      while (!COLLECTION_ITEM_TYPES.includes(itemType)) {
        itemType = await askRequired("Tipo de elemento");
        if (!COLLECTION_ITEM_TYPES.includes(itemType)) {
          console.log("Tipo no válido. Elegí uno de los tipos indicados.");
        }
      }
    }

    const category = await askRequired("Categoría", options.category || "");
    const date = options.date
      ? await askDate("Fecha o año del elemento", options.date)
      : await askDate("Fecha del elemento (opcional, YYYY-MM-DD)", "", true);
    const code =
      options.code || (await ask("Código de inventario (opcional)", ""));

    data.type = itemType;
    data.category = category;
    // CollectionItem requiere un code en el tipo TypeScript actual.
    data.code = code || `COL-${randomUUID().slice(0, 8).toUpperCase()}`;
    if (date) data.date = date;
  }

  return data;
}

// -----------------------------------------------------------------------------
// 5. Creación de rutas y estructura multimedia
// -----------------------------------------------------------------------------

/** Determina la ruta compartida debajo de content/ y media-library/. */
function buildRelativeDirectory(type, data, customFolder) {
  if (customFolder) return validateRelativeFolder(customFolder);

  const titleSlug = slugify(data.title);

  if (type === "event") {
    const year = data.date.slice(0, 4);
    return path.join(year, `${data.date}-${titleSlug}`);
  }

  if (type === "exhibition") {
    const year = data.startDate.slice(0, 4);
    return path.join(year, titleSlug);
  }

  return data.code ? `${slugify(data.code)}-${titleSlug}` : titleSlug;
}

/** Crea los directorios estándar sin borrar ni modificar archivos existentes. */
async function createMediaDirectories(mediaDirectory) {
  for (const folder of MEDIA_FOLDERS) {
    await mkdir(path.join(mediaDirectory, folder), { recursive: true });
  }
}

/** Comprueba si una ruta existe. */
async function exists(filePath) {
  try {
    await lstat(filePath);
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

// -----------------------------------------------------------------------------
// 6. Exploración y selección numerada de archivos multimedia
// -----------------------------------------------------------------------------

/**
 * Escanea exclusivamente cover/, images/, videos/, audio/ y documents/.
 * No sigue enlaces simbólicos y omite extensiones desconocidas.
 */
async function scanMediaFiles(mediaDirectory) {
  const files = [];

  async function walk(directory, rootFolder) {
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch (error) {
      if (error?.code === "ENOENT") return;
      throw error;
    }

    entries.sort((a, b) =>
      a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
    );

    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const fullPath = path.join(directory, entry.name);

      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        await walk(fullPath, rootFolder);
        continue;
      }
      if (!entry.isFile()) continue;

      const relativeFile = toPosixPath(path.relative(mediaDirectory, fullPath));
      const type = inferMediaType(relativeFile);
      if (!type) continue;

      files.push({
        file: relativeFile,
        type,
        folder: rootFolder,
        fullPath,
      });
    }
  }

  for (const folder of MEDIA_FOLDERS) {
    await walk(path.join(mediaDirectory, folder), folder);
  }

  files.sort((a, b) =>
    a.file.localeCompare(b.file, "es", { sensitivity: "base" }),
  );
  return files;
}

/** Imprime un listado numerado y legible de los archivos detectados. */
function displayMediaFiles(files) {
  console.log("\nArchivos multimedia encontrados:");

  if (files.length === 0) {
    console.log("  No se encontraron archivos con extensiones admitidas.");
    return;
  }

  files.forEach((file, index) => {
    const label = file.type.toUpperCase().padEnd(8, " ");
    console.log(
      `  ${String(index + 1).padStart(3, " ")}. [${label}] ${file.file}`,
    );
  });
}

/**
 * Interpreta selecciones como "1,2,5", "1-4,8" o "all".
 * Devuelve índices únicos, ordenados y basados en cero.
 */
function parseSelection(value, total) {
  const inputValue = value.trim().toLowerCase();
  if (inputValue === "all" || inputValue === "todos") {
    return Array.from({ length: total }, (_, index) => index);
  }
  if (!inputValue) return [];

  const selected = new Set();
  for (const part of inputValue.split(",").map((item) => item.trim())) {
    if (/^\d+$/.test(part)) {
      const number = Number(part);
      if (number < 1 || number > total)
        throw new Error(`El número ${number} está fuera del listado.`);
      selected.add(number - 1);
      continue;
    }

    const range = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (start < 1 || end > total || start > end) {
        throw new Error(`El rango '${part}' no es válido.`);
      }
      for (let number = start; number <= end; number += 1)
        selected.add(number - 1);
      continue;
    }

    throw new Error(`Selección no válida: '${part}'.`);
  }

  return [...selected].sort((a, b) => a - b);
}

/** Repite la pregunta hasta obtener una selección correcta. */
async function chooseFiles(files) {
  if (files.length === 0) return [];

  while (true) {
    const answer = await ask(
      "Números a incorporar (ej. 1,2,5-8; 'all' para todos; Enter para ninguno)",
    );
    try {
      return parseSelection(answer, files.length).map((index) => files[index]);
    } catch (error) {
      console.log(`Selección inválida: ${error.message}`);
    }
  }
}

// -----------------------------------------------------------------------------
// 7. Construcción de publish.json y metadatos opcionales
// -----------------------------------------------------------------------------

/** Crea una entrada compatible con el formato que consume sync-content.mjs. */
function createManifestAsset(file) {
  const asset = {
    file: file.file,
    type: file.type,
  };

  if (file.folder === "cover") asset.role = "cover";
  if (file.type === "image") {
    asset.alt = "";
    asset.caption = "";
  } else {
    asset.caption = "";
  }
  if (file.type === "audio" || file.type === "document") asset.title = "";

  return asset;
}

/** Permite completar los metadatos ahora o dejarlos para manage-metadata.mjs. */
async function completeMetadataNow(assets) {
  const answer = (
    await ask("¿Querés completar los metadatos ahora? (s/N)", "n")
  ).toLowerCase();
  if (!["s", "si", "sí", "y", "yes"].includes(answer)) return;

  for (const asset of assets) {
    console.log(`\n${asset.file} (${asset.type})`);

    if (asset.type === "image") {
      asset.alt = await askRequired("Descripción alternativa (alt)");
      const caption = await ask("Leyenda (opcional)", "");
      if (caption) asset.caption = caption;
    } else {
      if (asset.type === "audio" || asset.type === "document") {
        const title = await ask("Título (opcional)", "");
        if (title) asset.title = title;
      }
      const caption = await ask("Descripción o leyenda (opcional)", "");
      if (caption) asset.caption = caption;
    }
  }
}

/** Garantiza que el manifiesto no tenga más de una portada. */
function validateCoverSelection(assets) {
  const covers = assets.filter((asset) => asset.role === "cover");
  if (covers.length > 1) {
    throw new Error(
      "Seleccionaste más de un archivo dentro de cover/. El sincronizador admite una sola portada por registro.",
    );
  }
}

// -----------------------------------------------------------------------------
// 8. Escritura segura de los archivos JSON
// -----------------------------------------------------------------------------

/** Escribe un JSON nuevo sin sobrescribir un archivo que ya exista. */
async function createJsonFile(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, {
    encoding: "utf8",
    flag: "wx",
  });
}

// -----------------------------------------------------------------------------
// 9. Flujo principal
// -----------------------------------------------------------------------------

async function main() {
  try {
    let type = options.type;
    if (!type) type = await chooseContentType();
    if (!Object.hasOwn(CONTENT_CONFIG, type)) {
      throw new Error("Tipo desconocido. Usá event, exhibition o collection.");
    }

    const config = CONTENT_CONFIG[type];
    console.log(
      `\nMuseo Tito Pomponi — creación de ${config.label.toLowerCase()}`,
    );

    const data = await collectRecordData(type);
    const relativeDirectory = buildRelativeDirectory(
      type,
      data,
      options.folder,
    );
    const contentDirectory = path.join(
      ROOTS.content,
      config.plural,
      relativeDirectory,
    );
    const mediaDirectory = path.join(
      ROOTS.media,
      config.plural,
      relativeDirectory,
    );
    const descriptorPath = path.join(contentDirectory, config.descriptor);
    const manifestPath = path.join(mediaDirectory, "publish.json");

    // Verificar ambos JSON antes de crear directorios o escribir contenido.
    if (await exists(descriptorPath)) {
      throw new Error(
        `Ya existe ${path.relative(PROJECT_ROOT, descriptorPath)}. No se sobrescribió.`,
      );
    }
    if (await exists(manifestPath)) {
      throw new Error(
        `Ya existe ${path.relative(PROJECT_ROOT, manifestPath)}. No se sobrescribió.`,
      );
    }

    // La carpeta multimedia puede existir previamente: por ejemplo, para
    // incorporar al sistema un evento cuyas fotografías ya fueron copiadas.
    await mkdir(contentDirectory, { recursive: true });
    await createMediaDirectories(mediaDirectory);

    const files = await scanMediaFiles(mediaDirectory);
    displayMediaFiles(files);
    const selectedFiles = await chooseFiles(files);
    const assets = selectedFiles.map(createManifestAsset);

    validateCoverSelection(assets);
    await completeMetadataNow(assets);

    const manifest = {
      version: 1,
      assets,
    };

    // event.json / exhibition.json / collection.json y publish.json se crean
    // sin sobrescribir archivos existentes.
    await createJsonFile(descriptorPath, data);
    try {
      await createJsonFile(manifestPath, manifest);
    } catch (error) {
      // Si falla la creación del manifiesto, no borramos el descriptor creado:
      // informamos claramente para que pueda completarse manualmente.
      throw new Error(
        `Se creó ${path.relative(PROJECT_ROOT, descriptorPath)}, pero no se pudo crear publish.json: ${error.message}`,
      );
    }

    console.log("\nContenido creado correctamente.");
    console.log(`Descriptor: ${path.relative(PROJECT_ROOT, descriptorPath)}`);
    console.log(`Manifiesto: ${path.relative(PROJECT_ROOT, manifestPath)}`);
    console.log(`Archivos seleccionados: ${assets.length}`);
    console.log(
      "Estado inicial: draft (no se publicará hasta cambiar publicationStatus a 'published').",
    );
    console.log(
      "Próximo paso: revisar los JSON y ejecutar content:sync -- --dry-run.",
    );
  } finally {
    rl.close();
  }
}

main().catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exitCode = 1;
});
