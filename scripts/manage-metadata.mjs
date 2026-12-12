#!/usr/bin/env node

/**
 * Administrador interactivo de manifiestos publish.json.
 *
 * Permite:
 *   1. Editar alt, caption, title, poster y role de archivos seleccionados.
 *   2. Agregar archivos nuevos de la carpeta multimedia a publish.json.
 *   3. Quitar entradas del manifiesto sin borrar archivos físicos.
 *
 * No copia, modifica, renombra ni elimina archivos multimedia. Tampoco toca
 * event.json, exhibition.json o collection.json.
 *
 * Formato compatible con scripts/sync-content.mjs:
 *   { "version": 1, "assets": [{ "file": "images/001.jpg", "type": "image", ... }] }
 *
 * Ejemplos:
 *   node scripts/manage-metadata.mjs
 *   node scripts/manage-metadata.mjs --type event
 *   node scripts/manage-metadata.mjs --type event --action edit
 *   node scripts/manage-metadata.mjs --help
 */

import {
  lstat,
  readFile,
  readdir,
  rename,
  mkdir,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

// -----------------------------------------------------------------------------
// 1. Configuración
// -----------------------------------------------------------------------------

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, "..");
const CONTENT_ROOT = path.join(PROJECT_ROOT, "content");
const MEDIA_ROOT = path.join(PROJECT_ROOT, "media-library");

const CONFIG = {
  event: { plural: "events", descriptor: "event.json", label: "Evento" },
  exhibition: {
    plural: "exhibitions",
    descriptor: "exhibition.json",
    label: "Exposición",
  },
  collection: {
    plural: "collections",
    descriptor: "collection.json",
    label: "Elemento de colección",
  },
};

const MEDIA_FOLDERS = ["cover", "images", "videos", "audio", "documents"];
const MEDIA_EXTENSIONS = {
  image: new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif"]),
  video: new Set([".mp4", ".webm", ".ogv", ".mov"]),
  audio: new Set([".mp3", ".wav", ".ogg", ".m4a", ".aac", ".flac"]),
  document: new Set([".pdf", ".doc", ".docx", ".odt", ".txt", ".rtf"]),
};

const options = parseArguments(process.argv.slice(2));
const rl = createInterface({ input, output });

// -----------------------------------------------------------------------------
// 2. Argumentos, entrada y utilidades generales
// -----------------------------------------------------------------------------

/** Convierte los argumentos --name value en un objeto. */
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

function printHelp() {
  console.log(`
Administrador de metadatos - Museo Tito Pomponi

Uso:
  node scripts/manage-metadata.mjs
  node scripts/manage-metadata.mjs --type event
  node scripts/manage-metadata.mjs --type event --action edit

Opciones:
  --type    event | exhibition | collection
  --folder  Ruta relativa del registro debajo de media-library/<tipo>
  --action  edit | add | remove
  --help    Muestra esta ayuda

El script modifica únicamente publish.json. Nunca modifica archivos multimedia.
`);
}

async function ask(question, defaultValue = "") {
  const suffix = defaultValue ? ` [${defaultValue}]` : "";
  const answer = (await rl.question(`${question}${suffix}: `)).trim();
  return answer || defaultValue;
}

async function askRequired(question) {
  while (true) {
    const answer = await ask(question);
    if (answer.trim()) return answer.trim();
    console.log("Este campo es obligatorio.");
  }
}

function toPosixPath(value) {
  return value.split(path.sep).join("/");
}

function inferMediaType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  for (const [type, extensions] of Object.entries(MEDIA_EXTENSIONS)) {
    if (extensions.has(extension)) return type;
  }
  return null;
}

function isSafeRelativePath(filePath) {
  if (typeof filePath !== "string" || !filePath.trim()) return false;
  if (filePath.includes("\\") || path.posix.isAbsolute(filePath)) return false;
  const parts = filePath.split("/");
  return !parts.some((part) => !part || part === "." || part === "..");
}

async function pathExists(filePath) {
  try {
    await lstat(filePath);
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

/** Lee y valida un JSON con mensajes de error contextuales. */
async function readJson(filePath) {
  const text = await readFile(filePath, "utf8");
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(
      `JSON inválido en ${path.relative(PROJECT_ROOT, filePath)}: ${error.message}`,
    );
  }
}

/** Escribe JSON de forma atómica para reducir el riesgo de archivos parciales. */
async function writeJsonAtomic(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await rename(temporaryPath, filePath);
}

// -----------------------------------------------------------------------------
// 3. Selección del tipo y descubrimiento de registros
// -----------------------------------------------------------------------------

async function chooseType() {
  while (true) {
    console.log("\n¿Qué tipo de contenido querés administrar?");
    console.log("  1. Eventos");
    console.log("  2. Exposiciones");
    console.log("  3. Colecciones");
    const answer = await ask("Seleccioná 1, 2 o 3");
    const value = { 1: "event", 2: "exhibition", 3: "collection" }[answer];
    if (value) return value;
    console.log("Opción no válida.");
  }
}

/**
 * Busca descriptores debajo de content/<tipo> y empareja cada uno con la carpeta
 * equivalente en media-library/<tipo>.
 */
async function discoverRecords(type) {
  const config = CONFIG[type];
  const contentTypeRoot = path.join(CONTENT_ROOT, config.plural);
  const mediaTypeRoot = path.join(MEDIA_ROOT, config.plural);
  const records = [];

  async function walk(directory) {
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
    const descriptorEntry = entries.find(
      (entry) => entry.isFile() && entry.name === config.descriptor,
    );

    if (descriptorEntry) {
      const relativeDirectory = path.relative(contentTypeRoot, directory);
      const descriptorPath = path.join(directory, config.descriptor);
      const mediaDirectory = path.join(mediaTypeRoot, relativeDirectory);
      const data = await readJson(descriptorPath);
      records.push({
        data,
        descriptorPath,
        relativeDirectory: toPosixPath(relativeDirectory),
        mediaDirectory,
        manifestPath: path.join(mediaDirectory, "publish.json"),
      });
    }

    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      await walk(path.join(directory, entry.name));
    }
  }

  await walk(contentTypeRoot);
  return records;
}

async function chooseRecord(records) {
  if (options.folder) {
    const requested = options.folder.replaceAll("\\", "/");
    const record = records.find((item) => item.relativeDirectory === requested);
    if (!record)
      throw new Error(`No se encontró el registro con ruta '${requested}'.`);
    return record;
  }

  if (records.length === 0) {
    throw new Error(
      "No se encontraron registros. Primero creá el contenido con create-content.mjs.",
    );
  }

  console.log("\nRegistros disponibles:");
  records.forEach((record, index) => {
    const date = record.data.date ?? record.data.startDate ?? "sin fecha";
    console.log(
      `  ${index + 1}. ${record.data.title ?? "Sin título"} (${date})`,
    );
    console.log(`     ${record.relativeDirectory}`);
  });

  while (true) {
    const answer = await ask("Número del registro");
    const number = Number(answer);
    if (Number.isInteger(number) && number >= 1 && number <= records.length) {
      return records[number - 1];
    }
    console.log("Selección no válida.");
  }
}

// -----------------------------------------------------------------------------
// 4. Lectura del manifiesto y escaneo de archivos disponibles
// -----------------------------------------------------------------------------

async function loadManifest(manifestPath) {
  if (!(await pathExists(manifestPath))) {
    return { version: 1, assets: [] };
  }

  const manifest = await readJson(manifestPath);
  if (!manifest || manifest.version !== 1 || !Array.isArray(manifest.assets)) {
    throw new Error("publish.json debe contener version: 1 y un array assets.");
  }
  return manifest;
}

/** Escanea las carpetas multimedia permitidas sin seguir enlaces simbólicos. */
async function scanAvailableFiles(mediaDirectory) {
  const files = [];

  async function walk(directory) {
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
        await walk(fullPath);
      } else if (entry.isFile()) {
        const relativeFile = toPosixPath(
          path.relative(mediaDirectory, fullPath),
        );
        const topFolder = relativeFile.split("/")[0];
        if (!MEDIA_FOLDERS.includes(topFolder)) continue;
        const type = inferMediaType(relativeFile);
        if (type) files.push({ file: relativeFile, type });
      }
    }
  }

  for (const folder of MEDIA_FOLDERS) {
    await walk(path.join(mediaDirectory, folder));
  }

  files.sort((a, b) =>
    a.file.localeCompare(b.file, "es", { sensitivity: "base" }),
  );
  return files;
}

function printAssets(assets) {
  if (assets.length === 0) {
    console.log("  No hay archivos en publish.json.");
    return;
  }
  assets.forEach((asset, index) => {
    const details =
      asset.type === "image"
        ? `alt: ${asset.alt?.trim() ? "completo" : "PENDIENTE"}`
        : `caption: ${asset.caption?.trim() ? "completo" : "vacío"}`;
    console.log(`  ${index + 1}. [${asset.type}] ${asset.file} — ${details}`);
  });
}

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
        throw new Error(`Número fuera de rango: ${number}.`);
      selected.add(number - 1);
      continue;
    }
    const range = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!range) throw new Error(`Selección no válida: '${part}'.`);
    const start = Number(range[1]);
    const end = Number(range[2]);
    if (start < 1 || end > total || start > end)
      throw new Error(`Rango no válido: '${part}'.`);
    for (let number = start; number <= end; number += 1)
      selected.add(number - 1);
  }
  return [...selected].sort((a, b) => a - b);
}

async function askSelection(total, prompt) {
  while (true) {
    const answer = await ask(prompt);
    try {
      return parseSelection(answer, total);
    } catch (error) {
      console.log(error.message);
    }
  }
}

// -----------------------------------------------------------------------------
// 5. Edición de metadatos de los assets ya seleccionados
// -----------------------------------------------------------------------------

/**
 * Permite conservar el valor actual pulsando Enter o borrar un valor opcional
 * escribiendo '-'. Para alt, el campo puede quedar vacío durante un borrador,
 * pero sync-content.mjs lo exigirá antes de publicar una imagen.
 */
async function updateTextField(asset, field, label, required = false) {
  const current = typeof asset[field] === "string" ? asset[field] : "";
  const answer = await ask(`${label} (Enter conserva; - borra)`, current);

  if (answer === "-") {
    if (required) asset[field] = "";
    else delete asset[field];
    return;
  }

  // Los campos opcionales de tipo ruta (por ejemplo poster) deben omitirse
  // cuando están vacíos: una cadena vacía no es una ruta válida para el sync.
  if (!answer.trim() && !current && !required) {
    delete asset[field];
    return;
  }

  if (required && !answer.trim()) {
    console.log(
      "La descripción alternativa está vacía. Podrás completarla antes de publicar.",
    );
    asset[field] = "";
    return;
  }
  asset[field] = answer;
}

async function editAssets(assets) {
  if (assets.length === 0) {
    console.log("No hay assets para editar.");
    return false;
  }

  console.log("\nArchivos actualmente seleccionados:");
  printAssets(assets);
  const selectedIndices = await askSelection(
    assets.length,
    "¿Qué archivos querés editar? (números, rangos o all)",
  );

  for (const index of selectedIndices) {
    const asset = assets[index];
    console.log(`\n${asset.file} (${asset.type})`);

    if (asset.type === "image") {
      await updateTextField(asset, "alt", "Texto alternativo (alt)", true);
      await updateTextField(asset, "caption", "Leyenda");
      const isCover = asset.role === "cover";
      const coverAnswer = await ask(
        `¿Es la portada? (s/N)`,
        isCover ? "s" : "n",
      );
      if (["s", "si", "sí", "y", "yes"].includes(coverAnswer.toLowerCase())) {
        asset.role = "cover";
      } else {
        delete asset.role;
      }
    } else {
      if (asset.type === "audio" || asset.type === "document") {
        await updateTextField(asset, "title", "Título");
      }
      await updateTextField(asset, "caption", "Descripción o leyenda");
      if (asset.type === "video") {
        await updateTextField(
          asset,
          "poster",
          "Ruta relativa del poster (imagen)",
        );
      }
    }
  }

  const covers = assets.filter((asset) => asset.role === "cover");
  if (covers.length > 1) {
    throw new Error(
      "Hay más de una portada. Dejá solamente un asset con role: 'cover'.",
    );
  }
  return selectedIndices.length > 0;
}

// -----------------------------------------------------------------------------
// 6. Incorporación de archivos nuevos al manifiesto
// -----------------------------------------------------------------------------

function createAssetEntry(file) {
  const asset = { file: file.file, type: file.type };
  if (file.file.startsWith("cover/")) asset.role = "cover";
  if (file.type === "image") {
    asset.alt = "";
    asset.caption = "";
  } else {
    asset.caption = "";
  }
  if (file.type === "audio" || file.type === "document") asset.title = "";
  return asset;
}

async function addAssets(record, manifest) {
  const available = await scanAvailableFiles(record.mediaDirectory);
  const existing = new Set(manifest.assets.map((asset) => asset.file));
  const newFiles = available.filter((file) => !existing.has(file.file));

  if (newFiles.length === 0) {
    console.log("No se encontraron archivos nuevos para incorporar.");
    return false;
  }

  console.log("\nArchivos disponibles que todavía no están seleccionados:");
  newFiles.forEach((file, index) => {
    console.log(`  ${index + 1}. [${file.type}] ${file.file}`);
  });

  const selectedIndices = await askSelection(
    newFiles.length,
    "¿Qué archivos querés agregar? (números, rangos, all o Enter para ninguno)",
  );

  const additions = selectedIndices.map((index) =>
    createAssetEntry(newFiles[index]),
  );
  const existingCover = manifest.assets.some((asset) => asset.role === "cover");
  const newCovers = additions.filter((asset) => asset.role === "cover");
  if (existingCover && newCovers.length > 0) {
    throw new Error(
      "Ya existe una portada. Quitá o desmarcá la portada actual antes de agregar otra.",
    );
  }
  if (newCovers.length > 1) {
    throw new Error(
      "Seleccionaste más de un archivo dentro de cover/. Solo se admite una portada.",
    );
  }

  manifest.assets.push(...additions);
  console.log(
    `Se agregaron ${additions.length} entrada(s). Completá los metadatos antes de publicar.`,
  );
  return additions.length > 0;
}

// -----------------------------------------------------------------------------
// 7. Quitar entradas sin borrar archivos físicos
// -----------------------------------------------------------------------------

async function removeAssets(assets) {
  if (assets.length === 0) {
    console.log("No hay assets para quitar.");
    return false;
  }

  console.log("\nArchivos actualmente seleccionados:");
  printAssets(assets);
  const selectedIndices = await askSelection(
    assets.length,
    "¿Qué entradas querés quitar de publish.json? (números, rangos o all)",
  );

  if (selectedIndices.length === 0) return false;

  const selectedSet = new Set(selectedIndices);
  const removed = assets.filter((_, index) => selectedSet.has(index));
  assets.splice(
    0,
    assets.length,
    ...assets.filter((_, index) => !selectedSet.has(index)),
  );
  console.log(
    `Se quitaron ${removed.length} entrada(s) del manifiesto. Los archivos físicos permanecen intactos.`,
  );
  return true;
}

// -----------------------------------------------------------------------------
// 8. Menú principal y guardado
// -----------------------------------------------------------------------------

async function chooseAction() {
  if (options.action) {
    if (["edit", "add", "remove"].includes(options.action))
      return options.action;
    throw new Error("--action debe ser edit, add o remove.");
  }

  while (true) {
    console.log("\n¿Qué querés hacer?");
    console.log("  1. Editar metadatos de archivos seleccionados");
    console.log("  2. Agregar archivos nuevos a publish.json");
    console.log("  3. Quitar archivos de publish.json (sin borrarlos)");
    const answer = await ask("Seleccioná 1, 2 o 3");
    const action = { 1: "edit", 2: "add", 3: "remove" }[answer];
    if (action) return action;
    console.log("Opción no válida.");
  }
}

async function main() {
  try {
    if (options.help) {
      printHelp();
      return;
    }

    let type = options.type;
    if (!type) type = await chooseType();
    if (!Object.hasOwn(CONFIG, type)) {
      throw new Error("Tipo desconocido. Usá event, exhibition o collection.");
    }

    const records = await discoverRecords(type);
    const record = await chooseRecord(records);

    if (!(await pathExists(record.mediaDirectory))) {
      throw new Error(
        `No existe la carpeta multimedia: ${record.mediaDirectory}`,
      );
    }

    const manifest = await loadManifest(record.manifestPath);
    const action = await chooseAction();
    let changed = false;

    if (action === "edit") changed = await editAssets(manifest.assets);
    if (action === "add") changed = await addAssets(record, manifest);
    if (action === "remove") changed = await removeAssets(manifest.assets);

    if (!changed) {
      console.log("\nNo hubo cambios. No se modificó publish.json.");
      return;
    }

    await writeJsonAtomic(record.manifestPath, manifest);
    console.log(
      `\nManifiesto actualizado: ${path.relative(PROJECT_ROOT, record.manifestPath)}`,
    );
    console.log(`Total de archivos seleccionados: ${manifest.assets.length}`);
    console.log(
      "Próximo paso: revisar los metadatos y ejecutar content:sync -- --dry-run.",
    );
  } finally {
    rl.close();
  }
}

main().catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exitCode = 1;
});
