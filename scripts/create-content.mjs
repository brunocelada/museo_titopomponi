#!/usr/bin/env node

/**
 * Creador interactivo de contenido para el Museo Tito Pomponi.
 *
 * Responsabilidades:
 * - Descubrir registros multimedia existentes a partir de files.txt.
 * - Crear descriptores dentro de content/, replicando la ruta de media-library/.
 * - Crear publish.json con los archivos enumerados en files.txt.
 * - Completar automáticamente alt de imágenes cuando falte.
 * - Ofrecer la ejecución de manage-metadata.mjs al finalizar.
 *
 * No copia archivos multimedia. sync-content.mjs es el único responsable de
 * copiarlos a public/media/ y generar src/data/generated/.
 *
 * Formato de files.txt: una ruta relativa por línea, respecto de la carpeta
 * del registro. Ejemplos: images/001.jpg, videos/entrevista.mp4.
 * Se admiten líneas vacías y comentarios que comiencen con #.
 */

import { randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { spawnSync } from "node:child_process";
import { createLogger, runWithLogging } from "./lib/logger.mjs";
import { createRequire } from "node:module";

import {
  CONTENT_CONFIG,
  FILE_LIST_NAME,
  MEDIA_EXTENSIONS,
  MEDIA_FOLDERS,
  ROOT_FOLDER_NAMES,
  WEEKDAY_OPTIONS,
} from "./config/create-content.config.mjs";

const require = createRequire(import.meta.url);

const COLLECTION_ITEM_TAXONOMY = require("../config/collection-item-taxonomy.json");

const COLLECTION_ITEM_TYPES = Object.keys(COLLECTION_ITEM_TAXONOMY.types);

const COLLECTION_ITEM_CATEGORIES = Object.keys(
  COLLECTION_ITEM_TAXONOMY.categories,
);

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, "..");
const logger = createLogger("create-content");

const TAXONOMY_FILE = path.join(
  PROJECT_ROOT,
  "config",
  "collection-item-taxonomy.json",
);
const CATEGORY_KEY_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

const ROOTS = {
  content: path.join(PROJECT_ROOT, ROOT_FOLDER_NAMES.content),
  media: path.join(PROJECT_ROOT, ROOT_FOLDER_NAMES.media),
};

function parseArguments(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!argument.startsWith("--")) continue;
    const key = argument.slice(2);
    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      parsed[key] = next;
      index += 1;
    } else {
      parsed[key] = true;
    }
  }
  return parsed;
}

const options = parseArguments(process.argv.slice(2));
const rl = createInterface({ input, output });

function printHelp() {
  console.log(`
Creador de contenidos - Museo Tito Pomponi

Uso:
  node scripts/create-content.mjs --type event
  node scripts/create-content.mjs --type exhibition
  node scripts/create-content.mjs --type collection-item
  node scripts/create-content.mjs --type collection

Opciones:
  --type       event | exhibition | collection-item | collection
  --folder     Ruta relativa debajo de media-library/<carpeta multimedia>
  --title      Título del contenido
  --date       Fecha YYYY-MM-DD (evento o elemento)
  --start-date Fecha inicial de una exposición (YYYY-MM-DD)
  --end-date   Fecha final opcional (YYYY-MM-DD)
  --start-time      Hora de inicio (HH:mm)
  --end-time        Hora de finalización (HH:mm)
  --days            Días de recurrencia, ej. "2,4"
  --recurrence-until Fecha límite de una actividad recurrente (YYYY-MM-DD)
  --code       Código institucional o de inventario
  --category   Categoría: ${COLLECTION_ITEM_CATEGORIES.join(", ")}
  --item-type  Tipo de elemento: ${COLLECTION_ITEM_TYPES.join(", ")}
  --help       Muestra esta ayuda

Cada registro multimedia debe contener files.txt con una ruta relativa por línea.
El script crea descriptores y publish.json; no copia archivos físicos.
`);
}

async function ask(question, defaultValue = "") {
  const suffix = defaultValue ? ` [${defaultValue}]` : "";
  const answer = (await rl.question(`${question}${suffix}: `)).trim();
  return answer || defaultValue;
}

async function askRequired(question, defaultValue = "") {
  while (true) {
    const answer = await ask(question, defaultValue);
    if (answer.trim()) return answer.trim();
    console.log("Este campo es obligatorio.");
  }
}

async function askYesNo(question, defaultNo = true) {
  const answer = (
    await ask(
      `${question} (${defaultNo ? "s/N" : "S/n"})`,
      defaultNo ? "n" : "s",
    )
  ).toLowerCase();
  return ["s", "si", "sí", "y", "yes"].includes(answer);
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

async function askDate(question, defaultValue = "", optional = false) {
  while (true) {
    const answer = await ask(question, defaultValue);
    if (optional && !answer) return undefined;
    if (isValidDate(answer)) return answer;
    console.log("Usá una fecha real con formato YYYY-MM-DD.");
  }
}

/** Permite seleccionar uno o varios días de la semana. */
async function askWeekdaySelection(defaultValue = "") {
  console.log("\nDías disponibles:");

  WEEKDAY_OPTIONS.forEach((day, index) => {
    console.log(`  ${index + 1}. ${day.label}`);
  });

  let currentDefault = defaultValue;

  while (true) {
    const answer = await ask(
      "Seleccioná los días (ej. 2,4 para martes y jueves)",
      currentDefault,
    );

    const parts = answer.split(",").map((part) => part.trim());

    if (parts.length === 0 || parts.some((part) => !/^\d+$/.test(part))) {
      console.log("Ingresá números separados por comas.");
      currentDefault = "";
      continue;
    }

    const numbers = parts.map(Number);

    if (
      numbers.some((number) => number < 1 || number > WEEKDAY_OPTIONS.length)
    ) {
      console.log("Hay números fuera del rango permitido.");
      currentDefault = "";
      continue;
    }

    if (new Set(numbers).size !== numbers.length) {
      console.log("No repitas días de la semana.");
      currentDefault = "";
      continue;
    }

    return numbers
      .sort((a, b) => a - b)
      .map((number) => WEEKDAY_OPTIONS[number - 1].value);
  }
}

async function addCollectionItemCategory() {
  let key;

  // Solicitar identificador interno.
  while (true) {
    key = (
      await askRequired("Identificador interno en inglés (kebab-case)")
    ).toLowerCase();

    if (!CATEGORY_KEY_PATTERN.test(key)) {
      console.log(
        "Formato no válido. Usá minúsculas, números y guiones. Ejemplo: historic-picture.",
      );
      continue;
    }

    if (Object.hasOwn(COLLECTION_ITEM_TAXONOMY.categories, key)) {
      console.log("Ese identificador ya existe.");
      continue;
    }

    break;
  }

  // Solicitar etiqueta visible.
  let label;

  while (true) {
    label = await askRequired("Nombre visible en español");

    const alreadyExists = Object.values(
      COLLECTION_ITEM_TAXONOMY.categories,
    ).some(
      (value) =>
        value.localeCompare(label, "es", {
          sensitivity: "base",
        }) === 0,
    );

    if (alreadyExists) {
      console.log("Ya existe una categoría con ese nombre.");
      continue;
    }

    break;
  }

  // Actualizar la clasificación en memoria.
  COLLECTION_ITEM_TAXONOMY.categories[key] = label;
  COLLECTION_ITEM_CATEGORIES.push(key);

  // Guardar la clasificación actualizada.
  try {
    await writeFile(
      TAXONOMY_FILE,
      `${JSON.stringify(COLLECTION_ITEM_TAXONOMY, null, 2)}\n`,
      "utf8",
    );
  } catch (error) {
    delete COLLECTION_ITEM_TAXONOMY.categories[key];
    COLLECTION_ITEM_CATEGORIES.pop();

    throw new Error(
      `No se pudo actualizar collection-item-taxonomy.json: ${error.message}`,
    );
  }

  console.log(`\nCategoría creada correctamente: ${label} (${key}).`);

  return key;
}

async function askCategorySelection() {
  console.log("\nCategorías disponibles:");

  COLLECTION_ITEM_CATEGORIES.forEach((category, index) => {
    const label = COLLECTION_ITEM_TAXONOMY.categories[category];

    console.log(`  ${index + 1}. ${label}`);
  });

  const addOption = COLLECTION_ITEM_CATEGORIES.length + 1;

  console.log(`  ${addOption}. Añadir nueva categoría`);

  while (true) {
    const answer = await ask("Seleccioná una opción");
    const number = Number(answer);

    if (
      Number.isInteger(number) &&
      number >= 1 &&
      number <= COLLECTION_ITEM_CATEGORIES.length
    ) {
      return COLLECTION_ITEM_CATEGORIES[number - 1];
    }

    if (number === addOption) {
      return await addCollectionItemCategory();
    }

    console.log("Selección no válida.");
  }
}

/** Solicita un horario opcional con formato HH:mm. */
async function askOptionalTime(question, defaultValue = "") {
  let currentDefault = defaultValue;

  while (true) {
    const answer = await ask(question, currentDefault);

    if (!answer) return undefined;

    if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(answer)) {
      return answer;
    }

    console.log("Usá el formato de 24 horas HH:mm, por ejemplo 16:30.");
    currentDefault = "";
  }
}

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toPosixPath(value) {
  return value.split(path.sep).join("/");
}

function validateRelativeDirectory(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("La ruta de carpeta no puede estar vacía.");
  }
  const normalized = value.replaceAll("\\", "/");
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

function inferMediaType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  for (const [type, extensions] of Object.entries(MEDIA_EXTENSIONS)) {
    if (extensions.has(extension)) return type;
  }
  return null;
}

async function pathExists(targetPath) {
  try {
    await lstat(targetPath);
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

async function ensureRegularFile(filePath, context) {
  let info;
  try {
    info = await lstat(filePath);
  } catch (error) {
    if (error?.code === "ENOENT")
      throw new Error(`${context}: no se encontró '${filePath}'.`);
    throw error;
  }
  if (info.isSymbolicLink() || !info.isFile()) {
    throw new Error(
      `${context}: '${filePath}' debe ser un archivo normal, no un enlace o directorio.`,
    );
  }
}

/** Busca carpetas de registros que contengan files.txt. */
async function findSourceFolders(type) {
  const config = CONTENT_CONFIG[type];
  if (!config.mediaKey) return [];

  const mediaRoot = path.join(ROOTS.media, config.mediaKey);
  if (!(await pathExists(mediaRoot))) return [];

  const matches = [];
  async function walk(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const listFile = entries.find(
      (entry) => entry.isFile() && entry.name === FILE_LIST_NAME,
    );
    if (listFile) {
      matches.push(directory);
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      if (entry.isSymbolicLink()) continue;
      await walk(path.join(directory, entry.name));
    }
  }

  await walk(mediaRoot);
  return matches.sort((a, b) =>
    a.localeCompare(b, "es", { sensitivity: "base" }),
  );
}

async function chooseSourceFolder(type) {
  const config = CONTENT_CONFIG[type];
  const mediaRoot = path.join(ROOTS.media, config.mediaKey);
  let candidates;

  if (options.folder) {
    const relativeDirectory = validateRelativeDirectory(options.folder);
    const selected = path.resolve(mediaRoot, relativeDirectory);
    const relativeCheck = path.relative(mediaRoot, selected);
    if (relativeCheck.startsWith("..") || path.isAbsolute(relativeCheck)) {
      throw new Error("La carpeta indicada queda fuera de media-library.");
    }
    await ensureRegularFile(
      path.join(selected, FILE_LIST_NAME),
      "Lista de archivos",
    );
    candidates = [selected];
  } else {
    candidates = await findSourceFolders(type);
  }

  const available = [];
  for (const directory of candidates) {
    const relativeDirectory = toPosixPath(path.relative(mediaRoot, directory));
    const contentDirectory = path.join(
      ROOTS.content,
      config.contentKey,
      relativeDirectory,
    );
    const descriptorPath = path.join(contentDirectory, config.descriptor);
    if (await pathExists(descriptorPath)) continue;
    available.push({ directory, relativeDirectory });
  }

  if (available.length === 0) {
    throw new Error(
      `No se encontraron carpetas pendientes con ${FILE_LIST_NAME} en media-library/${config.mediaKey}. Revisá que el archivo exista y que el registro no esté creado ya en content/.`,
    );
  }

  if (options.folder) return available[0];

  console.log("\nCarpetas multimedia disponibles:");
  available.forEach((item, index) => {
    console.log(`  ${index + 1}. ${item.relativeDirectory}`);
  });

  if (available.length === 1) return available[0];

  while (true) {
    const answer = await ask("Seleccioná el número de la carpeta");
    const number = Number(answer);
    if (Number.isInteger(number) && number >= 1 && number <= available.length) {
      return available[number - 1];
    }
    console.log("Selección no válida.");
  }
}

/** Lee, valida y clasifica las rutas indicadas en files.txt. */
async function readFileList(mediaDirectory) {
  const listPath = path.join(mediaDirectory, FILE_LIST_NAME);
  await ensureRegularFile(listPath, "Lista de archivos");
  const raw = await readFile(listPath, "utf8");
  const lines = raw.replace(/^\uFEFF/, "").split(/\r?\n/);
  const files = [];
  const seen = new Set();

  for (let index = 0; index < lines.length; index += 1) {
    const originalLine = lines[index].trim();
    if (!originalLine || originalLine.startsWith("#")) continue;

    const relativeFile = originalLine.replaceAll("\\", "/");
    const segments = relativeFile.split("/");
    if (
      relativeFile.startsWith("/") ||
      /^[a-zA-Z]:/.test(relativeFile) ||
      segments.some(
        (segment) => !segment || segment === "." || segment === "..",
      )
    ) {
      throw new Error(
        `${FILE_LIST_NAME}, línea ${index + 1}: ruta no válida '${originalLine}'.`,
      );
    }

    const topFolder = segments[0];
    if (!MEDIA_FOLDERS.includes(topFolder)) {
      throw new Error(
        `${FILE_LIST_NAME}, línea ${index + 1}: '${originalLine}' debe estar dentro de ${MEDIA_FOLDERS.join(", ")} .`,
      );
    }

    if (seen.has(relativeFile)) {
      throw new Error(
        `${FILE_LIST_NAME}, línea ${index + 1}: '${relativeFile}' está repetido.`,
      );
    }
    seen.add(relativeFile);

    const type = inferMediaType(relativeFile);
    if (!type) {
      throw new Error(
        `${FILE_LIST_NAME}, línea ${index + 1}: extensión no admitida en '${relativeFile}'.`,
      );
    }
    if (topFolder === "cover" && type !== "image") {
      throw new Error(
        `${FILE_LIST_NAME}, línea ${index + 1}: cover/ solo puede contener imágenes.`,
      );
    }

    const fullPath = path.resolve(mediaDirectory, ...segments);
    const relativeCheck = path.relative(mediaDirectory, fullPath);
    if (relativeCheck.startsWith("..") || path.isAbsolute(relativeCheck)) {
      throw new Error(
        `${FILE_LIST_NAME}, línea ${index + 1}: la ruta sale de la carpeta del registro.`,
      );
    }
    await ensureRegularFile(fullPath, `${FILE_LIST_NAME}, línea ${index + 1}`);

    files.push({
      file: relativeFile,
      type,
      role: topFolder === "cover" ? "cover" : undefined,
    });
  }

  if (files.length === 0) {
    throw new Error(`${FILE_LIST_NAME} no contiene rutas de archivos válidas.`);
  }

  const coverCount = files.filter((file) => file.role === "cover").length;
  if (coverCount > 1) {
    throw new Error(
      `${FILE_LIST_NAME}: solo se admite una imagen dentro de cover/.`,
    );
  }

  return files;
}

function defaultAlt(type) {
  const labels = {
    event: "del evento",
    exhibition: "de la exposición",
    "collection-item": "de la colección",
  };
  const context = labels[type] ?? "del contenido";
  return `Imagen ${context}`;
}

function createManifestAsset(file, type) {
  const asset = { file: file.file, type: file.type };
  if (file.role) asset.role = file.role;
  if (file.type === "image") {
    asset.alt =
      file.role === "cover"
        ? `Portada ${defaultAlt(type).replace(/^Imagen /, "")}`
        : defaultAlt(type);
  }
  if (file.type === "document") {
    asset.fileName = path.posix.basename(file.file);
  }
  return asset;
}

function ensureImageAltDefaults(assets, type) {
  let updated = false;
  for (const asset of assets) {
    if (asset.type !== "image") continue;
    if (typeof asset.alt !== "string" || !asset.alt.trim()) {
      asset.alt = defaultAlt(type);
      updated = true;
    }
  }
  return updated;
}

async function collectRecordData(type, relativeDirectory = "") {
  const config = CONTENT_CONFIG[type];
  const folderName = relativeDirectory ? path.basename(relativeDirectory) : "";
  const suggestedTitle = folderName
    .replace(/^\d{4}-\d{2}-\d{2}-/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
  const title = await askRequired("Título", options.title || suggestedTitle);
  const description = await ask("Descripción", "");
  const data = {
    id: `${config.idPrefix}_${randomUUID()}`,
    slug: slugify(title),
    title,
    description,
    publicationStatus: "draft",
  };

  if (type === "event") {
    const folderDate = folderName.match(/^(\d{4}-\d{2}-\d{2})-/)?.[1] ?? "";

    const dateDefault =
      options.date || (isValidDate(folderDate) ? folderDate : "");

    const isRecurring = await askYesNo(
      "¿Es una actividad recurrente semanal?",
      true,
    );

    if (isRecurring && options["end-date"]) {
      throw new Error(
        "Para una actividad recurrente utilizá --recurrence-until en lugar de --end-date.",
      );
    }

    const date = await askDate(
      isRecurring
        ? "Fecha de inicio de la actividad (YYYY-MM-DD)"
        : "Fecha del evento (YYYY-MM-DD)",
      dateDefault,
    );

    data.date = date;

    if (isRecurring) {
      const daysOfWeek = await askWeekdaySelection(options.days || "");

      let untilDefault = options["recurrence-until"] || "";
      let until;

      while (true) {
        until = await askDate(
          "Fecha de finalización de la actividad (opcional, Enter para omitir)",
          untilDefault,
          true,
        );

        if (!until || until >= date) break;

        console.log(
          "La fecha de finalización no puede ser anterior a la fecha de inicio.",
        );

        untilDefault = "";
      }

      data.recurrence = {
        frequency: "weekly",
        daysOfWeek,
        ...(until ? { until } : {}),
      };
    } else {
      const endDate = options["end-date"]
        ? await askDate("Fecha de finalización", options["end-date"])
        : await askDate(
            "Fecha de finalización (opcional, Enter para omitir)",
            "",
            true,
          );

      if (endDate) data.endDate = endDate;
    }

    const startTime = await askOptionalTime(
      "Hora de inicio (opcional, HH:mm)",
      options["start-time"] || "",
    );

    const endTime = await askOptionalTime(
      "Hora de finalización (opcional, HH:mm)",
      options["end-time"] || "",
    );

    const location = await ask("Ubicación", "Museo Tito Pomponi");

    if (startTime) data.startTime = startTime;
    if (endTime) data.endTime = endTime;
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

  if (type === "collection-item") {
    let itemType =
      typeof options["item-type"] === "string"
        ? options["item-type"].trim()
        : "";

    while (!COLLECTION_ITEM_TYPES.includes(itemType)) {
      console.log(`\nTipos disponibles: ${COLLECTION_ITEM_TYPES.join(", ")}`);
      itemType = await askRequired("Tipo de elemento");

      if (!COLLECTION_ITEM_TYPES.includes(itemType)) {
        console.log("Tipo no válido. Elegí uno de los tipos indicados.");
      }
    }

    if (options.category === true) {
      throw new Error(
        "--category requiere un identificador o nombre de categoría.",
      );
    }

    const requestedCategory =
      typeof options.category === "string" ? options.category.trim() : "";

    const category = requestedCategory
      ? COLLECTION_ITEM_CATEGORIES.find(
          (key) =>
            key.toLowerCase() === requestedCategory.toLowerCase() ||
            COLLECTION_ITEM_TAXONOMY.categories[key].localeCompare(
              requestedCategory,
              "es",
              { sensitivity: "base" },
            ) === 0,
        )
      : await askCategorySelection();

    if (!category) {
      throw new Error(
        `Categoría no válida. Opciones disponibles: ${COLLECTION_ITEM_CATEGORIES.join(", ")}.`,
      );
    }
    const date = options.date
      ? await askDate("Fecha del elemento (YYYY-MM-DD)", options.date)
      : await askDate("Fecha del elemento (opcional, YYYY-MM-DD)", "", true);
    data.type = itemType;
    data.category = category;
    if (options.code) data.code = options.code;
    if (date) data.date = date;
  }

  if (type === "collection" && options.code) {
    data.code = options.code;
  }

  return data;
}

async function createJsonFile(filePath, value) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, {
    encoding: "utf8",
    flag: "wx",
  });
}

async function chooseContentType() {
  console.log("\n¿Qué tipo de contenido querés crear?");
  console.log("  1. Evento");
  console.log("  2. Exposición");
  console.log("  3. Elemento de colección");
  console.log("  4. Colección");
  while (true) {
    const answer = await ask("Seleccioná 1, 2, 3 o 4");
    const type = {
      1: "event",
      2: "exhibition",
      3: "collection-item",
      4: "collection",
    }[answer];
    if (type) return type;
    console.log("Opción no válida.");
  }
}

function launchMetadataManager(type, relativeDirectory) {
  const managerPath = path.join(SCRIPT_DIR, "manage-metadata.mjs");
  const args = [managerPath, "--type", type, "--folder", relativeDirectory];
  const result = spawnSync(process.execPath, args, {
    cwd: PROJECT_ROOT,
    stdio: "inherit",
  });
  if (result.error)
    throw new Error(
      `No se pudo ejecutar manage-metadata.mjs: ${result.error.message}`,
    );
  if (result.status !== 0) {
    console.log(
      `manage-metadata.mjs finalizó con código ${result.status ?? "desconocido"}.`,
    );
  }
}

async function findCollectionFolders() {
  const mediaRoot = path.join(ROOTS.media, "collections");
  if (!(await pathExists(mediaRoot))) return [];
  const entries = await readdir(mediaRoot, { withFileTypes: true });
  const folders = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const directory = path.join(mediaRoot, entry.name);
    const relativeDirectory = entry.name;
    const collectionDescriptor = path.join(
      ROOTS.content,
      "collections",
      relativeDirectory,
      "collection.json",
    );
    if (await pathExists(collectionDescriptor)) continue;

    // Una carpeta se considera colección si contiene al menos un elemento
    // individual debajo, reconocido por su files.txt.
    const hasItemList = await directoryContainsFileList(directory);
    if (hasItemList) folders.push({ directory, relativeDirectory });
  }

  return folders.sort((a, b) =>
    a.relativeDirectory.localeCompare(b.relativeDirectory, "es", {
      sensitivity: "base",
    }),
  );
}

async function directoryContainsFileList(rootDirectory) {
  async function walk(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    if (
      entries.some((entry) => entry.isFile() && entry.name === FILE_LIST_NAME)
    )
      return true;
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      if (entry.isSymbolicLink()) continue;
      if (await walk(path.join(directory, entry.name))) return true;
    }
    return false;
  }
  return walk(rootDirectory);
}

async function chooseCollectionFolder() {
  const mediaRoot = path.join(ROOTS.media, "collections");
  let folders;
  if (options.folder) {
    const relativeDirectory = validateRelativeDirectory(options.folder);
    const directory = path.resolve(mediaRoot, relativeDirectory);
    const relativeCheck = path.relative(mediaRoot, directory);
    if (relativeCheck.startsWith("..") || path.isAbsolute(relativeCheck)) {
      throw new Error(
        "La carpeta indicada queda fuera de media-library/collections.",
      );
    }
    if (
      !(await pathExists(directory)) ||
      !(await directoryContainsFileList(directory))
    ) {
      throw new Error(
        `No se encontraron archivos files.txt dentro de media-library/collections/${relativeDirectory}.`,
      );
    }
    folders = [
      { directory, relativeDirectory: toPosixPath(relativeDirectory) },
    ];
  } else {
    folders = await findCollectionFolders();
  }

  if (folders.length === 0) {
    throw new Error(
      "No se encontraron carpetas de colección pendientes en media-library/collections.",
    );
  }
  if (options.folder) return folders[0];

  console.log("\nCarpetas de colecciones disponibles:");
  folders.forEach((folder, index) =>
    console.log(`  ${index + 1}. ${folder.relativeDirectory}`),
  );
  if (folders.length === 1) return folders[0];

  while (true) {
    const answer = await ask("Seleccioná el número de la colección");
    const number = Number(answer);
    if (Number.isInteger(number) && number >= 1 && number <= folders.length) {
      return folders[number - 1];
    }
    console.log("Selección no válida.");
  }
}

async function findCollectionItems(relativeDirectory) {
  const itemRoot = path.join(
    ROOTS.content,
    "collection-items",
    relativeDirectory,
  );
  if (!(await pathExists(itemRoot))) return [];
  const items = [];

  async function walk(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const descriptor = entries.find(
      (entry) => entry.isFile() && entry.name === "collection-item.json",
    );
    if (descriptor) {
      const descriptorPath = path.join(directory, descriptor.name);
      const data = JSON.parse(await readFile(descriptorPath, "utf8"));
      if (typeof data.id === "string" && data.id.trim()) {
        items.push({
          id: data.id,
          title: data.title ?? data.id,
          publicationStatus: data.publicationStatus,
        });
      }
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      await walk(path.join(directory, entry.name));
    }
  }

  await walk(itemRoot);
  return items.sort((a, b) =>
    a.title.localeCompare(b.title, "es", { sensitivity: "base" }),
  );
}

async function createCollectionRecord(type) {
  const config = CONTENT_CONFIG[type];
  const source = await chooseCollectionFolder();
  const data = await collectRecordData(type, source.relativeDirectory);
  const items = await findCollectionItems(source.relativeDirectory);

  if (items.length === 0) {
    throw new Error(
      `No se encontraron CollectionItem en content/collection-items/${source.relativeDirectory}. Primero creá los elementos individuales.`,
    );
  }

  data.itemIds = items.map((item) => item.id);
  console.log("\nElementos individuales asociados a esta colección:");
  items.forEach((item, index) => {
    console.log(`  ${index + 1}. ${item.title} [${item.id}]`);
  });

  const coverAnswer = await ask(
    "Número del elemento que se usará como portada (Enter para omitir)",
    "",
  );
  if (coverAnswer) {
    const coverIndex = Number(coverAnswer);
    if (
      !Number.isInteger(coverIndex) ||
      coverIndex < 1 ||
      coverIndex > items.length
    ) {
      throw new Error(
        "El número de portada no corresponde a un elemento de la lista.",
      );
    }
    data.coverItemId = items[coverIndex - 1].id;
  }

  const contentDirectory = path.join(
    ROOTS.content,
    config.contentKey,
    source.relativeDirectory,
  );
  const descriptorPath = path.join(contentDirectory, config.descriptor);
  if (await pathExists(descriptorPath)) {
    throw new Error(
      `Ya existe ${path.relative(PROJECT_ROOT, descriptorPath)}. No se sobrescribió.`,
    );
  }

  await createJsonFile(descriptorPath, data);
  await logger.success("Colección creada", {
    type,
    directory: source.relativeDirectory,
    descriptor: path.relative(PROJECT_ROOT, descriptorPath),
    associatedItems: items.length,
  });
  console.log("\nColección creada correctamente.");
  console.log(`Descriptor: ${path.relative(PROJECT_ROOT, descriptorPath)}`);
  console.log(`Elementos asociados: ${items.length}`);
  console.log(
    "Los archivos multimedia siguen perteneciendo a cada CollectionItem.",
  );
}
async function createMediaRecord(type) {
  const config = CONTENT_CONFIG[type];
  const source = await chooseSourceFolder(type);
  const data = await collectRecordData(type, source.relativeDirectory);
  const contentDirectory = path.join(
    ROOTS.content,
    config.contentKey,
    source.relativeDirectory,
  );
  const descriptorPath = path.join(contentDirectory, config.descriptor);
  const manifestPath = path.join(source.directory, "publish.json");

  if (await pathExists(descriptorPath)) {
    throw new Error(
      `Ya existe ${path.relative(PROJECT_ROOT, descriptorPath)}. No se sobrescribió.`,
    );
  }
  if (await pathExists(manifestPath)) {
    throw new Error(
      `Ya existe ${path.relative(PROJECT_ROOT, manifestPath)}. No se sobrescribió.`,
    );
  }

  const files = await readFileList(source.directory);
  const assets = files.map((file) => createManifestAsset(file, type));
  ensureImageAltDefaults(assets, type);

  await createJsonFile(descriptorPath, data);
  try {
    await createJsonFile(manifestPath, { version: 1, assets });
  } catch (error) {
    throw new Error(
      `Se creó ${path.relative(PROJECT_ROOT, descriptorPath)}, pero no se pudo crear publish.json: ${error.message}`,
    );
  }

  await logger.success("Contenido y manifiesto creados", {
    type,
    directory: source.relativeDirectory,
    descriptor: path.relative(PROJECT_ROOT, descriptorPath),
    manifest: path.relative(PROJECT_ROOT, manifestPath),
    assetCount: assets.length,
  });

  console.log("\nContenido creado correctamente.");
  console.log(`Descriptor: ${path.relative(PROJECT_ROOT, descriptorPath)}`);
  console.log(`Manifiesto: ${path.relative(PROJECT_ROOT, manifestPath)}`);
  console.log(
    `Carpeta multimedia: ${path.relative(PROJECT_ROOT, source.directory)}`,
  );
  console.log(`Archivos incluidos desde files.txt: ${assets.length}`);
  console.log(
    "alt de imágenes: verificado y completado con valores predeterminados cuando faltaba.",
  );
  console.log("Estado inicial: draft.");

  const runMetadata = await askYesNo(
    "¿Querés completar ahora los metadatos personalizados?",
    true,
  );
  if (!runMetadata) {
    await logger.info("Carga de metadatos pospuesta", {
      type,
      directory: source.relativeDirectory,
    });
    console.log(
      "\nCreación finalizada. La metadata puede completarse más adelante con content:metadata.",
    );
    return;
  }

  // Se cierra readline antes de transferir stdin/stdout al proceso hijo.
  rl.close();
  await logger.info("Se solicitó iniciar el administrador de metadatos", {
    type,
    directory: source.relativeDirectory,
  });
  console.log("\nIniciando manage-metadata.mjs...\n");
  launchMetadataManager(type, source.relativeDirectory);
}

async function main() {
  try {
    if (options.help) {
      printHelp();
      return;
    }

    const type = options.type || (await chooseContentType());
    if (!Object.hasOwn(CONTENT_CONFIG, type)) {
      throw new Error(
        "Tipo desconocido. Usá event, exhibition, collection-item o collection.",
      );
    }

    await logger.info("Tipo de contenido seleccionado", { type });

    console.log(
      `\nMuseo Tito Pomponi — creación de ${CONTENT_CONFIG[type].label.toLowerCase()}`,
    );

    if (type === "collection") {
      await createCollectionRecord(type);
    } else {
      await createMediaRecord(type);
    }
  } finally {
    rl.close();
  }
}

runWithLogging(logger, main).catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exitCode = 1;
});
