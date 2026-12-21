#!/usr/bin/env node

/**
 * Administrador de metadata de los manifiestos publish.json.
 *
 * Responsabilidades:
 * - Mostrar todos los archivos registrados en publish.json.
 * - Permitir metadata personalizada para archivos seleccionados.
 * - Aplicar caption/alt predeterminados en bloque al resto, si se solicita.
 * - Garantizar que ninguna imagen termine con alt vacío.
 *
 * No agrega ni elimina assets, no copia archivos físicos y no modifica
 * descriptores. La selección de archivos se controla mediante files.txt y
 * publish.json es generado por create-content.mjs.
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
import { createLogger, runWithLogging } from "./lib/logger.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, "..");
const CONTENT_ROOT = path.join(PROJECT_ROOT, "content");
const MEDIA_ROOT = path.join(PROJECT_ROOT, "media-library");
const logger = createLogger("manage-metadata");

const CONFIG = {
  event: {
    contentKey: "events",
    mediaKey: "events",
    descriptor: "event.json",
    label: "Evento",
  },
  exhibition: {
    contentKey: "exhibitions",
    mediaKey: "exhibitions",
    descriptor: "exhibition.json",
    label: "Exposición",
  },
  "collection-item": {
    contentKey: "collection-items",
    mediaKey: "collections",
    descriptor: "collection-item.json",
    label: "Elemento de colección",
  },
};

const MEDIA_EXTENSIONS = {
  image: new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif"]),
  video: new Set([".mp4", ".webm", ".ogv", ".mov"]),
  audio: new Set([".mp3", ".wav", ".ogg", ".m4a", ".aac", ".flac"]),
  document: new Set([".pdf", ".doc", ".docx", ".odt", ".txt", ".rtf"]),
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
Administrador de metadata - Museo Tito Pomponi

Uso:
  node scripts/manage-metadata.mjs
  node scripts/manage-metadata.mjs --type event
  node scripts/manage-metadata.mjs --type event --folder 2026/2026-02-14-carnavalfonzo

Opciones:
  --type    event | exhibition | collection-item
  --folder  Ruta relativa del registro debajo de media-library/<tipo>
  --help    Muestra esta ayuda

El script modifica únicamente publish.json. La lista de archivos se controla
mediante files.txt y no se agregan ni eliminan archivos desde este administrador.
`);
}

async function ask(question, defaultValue = "") {
  const suffix = defaultValue ? ` [${defaultValue}]` : "";
  const answer = (await rl.question(`${question}${suffix}: `)).trim();
  return answer || defaultValue;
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
  const segments = filePath.split("/");
  return !segments.some(
    (segment) => !segment || segment === "." || segment === "..",
  );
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

async function readJson(filePath) {
  const raw = await readFile(filePath, "utf8");
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `JSON inválido en ${path.relative(PROJECT_ROOT, filePath)}: ${error.message}`,
    );
  }
}

async function writeJsonAtomic(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await rename(temporaryPath, filePath);
}

async function chooseType() {
  console.log("\n¿Qué tipo de contenido querés administrar?");
  console.log("  1. Eventos");
  console.log("  2. Exposiciones");
  console.log("  3. Elementos de colección");
  while (true) {
    const answer = await ask("Seleccioná 1, 2 o 3");
    const type = { 1: "event", 2: "exhibition", 3: "collection-item" }[answer];
    if (type) return type;
    console.log("Opción no válida.");
  }
}

async function discoverRecords(type) {
  const config = CONFIG[type];
  const contentTypeRoot = path.join(CONTENT_ROOT, config.contentKey);
  const mediaTypeRoot = path.join(MEDIA_ROOT, config.mediaKey);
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
    const descriptor = entries.find(
      (entry) => entry.isFile() && entry.name === config.descriptor,
    );

    if (descriptor) {
      const relativeDirectory = path.relative(contentTypeRoot, directory);
      const descriptorPath = path.join(directory, config.descriptor);
      const mediaDirectory = path.join(mediaTypeRoot, relativeDirectory);
      records.push({
        data: await readJson(descriptorPath),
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
    if (!isSafeRelativePath(requested))
      throw new Error("--folder debe ser una ruta relativa válida.");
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

async function loadManifest(manifestPath) {
  if (!(await pathExists(manifestPath))) {
    throw new Error(
      `No existe el manifiesto: ${path.relative(PROJECT_ROOT, manifestPath)}`,
    );
  }
  const manifest = await readJson(manifestPath);
  if (!manifest || manifest.version !== 1 || !Array.isArray(manifest.assets)) {
    throw new Error("publish.json debe contener version: 1 y un array assets.");
  }
  return manifest;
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

function contextLabel(type) {
  if (type === "event") return "del evento";
  if (type === "exhibition") return "de la exposición";
  return "de la colección";
}

function defaultLabel(type, mediaType) {
  const labels = {
    image: "Imagen",
    video: "Video",
    audio: "Audio",
    document: "Documento",
  };
  return `${labels[mediaType]} ${contextLabel(type)}`;
}

function printAssets(assets) {
  if (assets.length === 0) {
    console.log("  No hay archivos en publish.json.");
    return;
  }
  assets.forEach((asset, index) => {
    const alt =
      asset.type === "image"
        ? `alt: ${asset.alt?.trim() ? "completo" : "PENDIENTE"}`
        : null;
    const caption = asset.caption?.trim()
      ? "caption: completo"
      : "caption: vacío";
    const description = asset.description?.trim()
      ? "description: completo"
      : "description: vacío";
    console.log(
      `  ${String(index + 1).padStart(2, " ")}. [${asset.type}] ${asset.file} — ${[alt, caption, description].filter(Boolean).join(" | ")}`,
    );
  });
}

async function updateTextField(
  asset,
  field,
  label,
  { required = false, defaultValue = "" } = {},
) {
  const current =
    typeof asset[field] === "string" ? asset[field] : defaultValue;
  const answer = await ask(`${label} (Enter conserva; - elimina)`, current);

  if (answer === "-") {
    if (required) {
      asset[field] = defaultValue;
      console.log(`El campo es obligatorio; se aplicó '${defaultValue}'.`);
    } else {
      delete asset[field];
    }
    return;
  }

  if (!answer.trim()) {
    if (required && !current.trim()) asset[field] = defaultValue;
    return;
  }

  asset[field] = answer;
}

async function editOneAsset(asset, type) {
  console.log(`\n${asset.file} (${asset.type})`);

  if (asset.type === "image") {
    await updateTextField(asset, "alt", "Texto alternativo (alt)", {
      required: true,
      defaultValue: defaultLabel(type, "image"),
    });
    await updateTextField(asset, "caption", "Título visible (caption)");
    await updateTextField(asset, "description", "Descripción ampliada");
    const isCover = asset.role === "cover";
    const coverAnswer = (
      await ask("¿Es la portada? (s/N)", isCover ? "s" : "n")
    ).toLowerCase();
    if (["s", "si", "sí", "y", "yes"].includes(coverAnswer))
      asset.role = "cover";
    else delete asset.role;
    return;
  }

  await updateTextField(asset, "caption", "Título visible (caption)");
  await updateTextField(asset, "description", "Descripción ampliada");

  if (asset.type === "video") {
    await updateTextField(asset, "poster", "Ruta relativa del poster (imagen)");
  }
  if (asset.type === "document") {
    await updateTextField(asset, "fileName", "Nombre de archivo mostrado", {
      defaultValue: path.posix.basename(asset.file),
    });
  }
}

async function applyDefaultsToRemaining(assets, remainingIndices, type) {
  if (remainingIndices.length === 0) return false;
  const shouldApply = await askYesNo(
    `¿Aplicar metadatos predeterminados a los ${remainingIndices.length} archivos restantes?`,
    true,
  );
  if (!shouldApply) return false;

  const remaining = remainingIndices.map((index) => assets[index]);
  const groups = ["image", "video", "audio", "document"];
  let changed = false;

  for (const mediaType of groups) {
    const group = remaining.filter((asset) => asset.type === mediaType);
    if (group.length === 0) continue;

    const label = defaultLabel(type, mediaType);
    console.log(
      `\nValores predeterminados para ${group.length} archivo(s) ${mediaType}:`,
    );

    const caption = await ask(`Caption para todos los ${mediaType}`, label);
    for (const asset of group) {
      if (caption === "-") delete asset.caption;
      else asset.caption = caption;
      changed = true;
    }

    if (mediaType === "image") {
      const alt = await ask("Alt para todas las imágenes", label);
      for (const asset of group) {
        asset.alt = alt === "-" ? label : alt;
        changed = true;
      }
    }
  }

  return changed;
}

function ensureImageAltDefaults(assets, type) {
  let changed = false;
  for (const asset of assets) {
    if (asset.type !== "image") continue;
    if (typeof asset.alt !== "string" || !asset.alt.trim()) {
      asset.alt = defaultLabel(type, "image");
      changed = true;
    }
  }
  return changed;
}

async function editAssets(assets, type) {
  if (assets.length === 0) {
    console.log("No hay archivos para administrar.");
    return false;
  }

  // Mostrar el índice completo antes de pedir cualquier selección.
  console.log("\nArchivos encontrados en publish.json:");
  printAssets(assets);

  const selectedIndices = await askSelection(
    assets.length,
    "¿Qué archivos querés personalizar? (números, rangos, all o Enter para ninguno)",
  );

  for (const index of selectedIndices) {
    await editOneAsset(assets[index], type);
  }

  const selectedSet = new Set(selectedIndices);
  const remainingIndices = assets
    .map((_, index) => index)
    .filter((index) => !selectedSet.has(index));
  const defaultsChanged = await applyDefaultsToRemaining(
    assets,
    remainingIndices,
    type,
  );
  const altChanged = ensureImageAltDefaults(assets, type);

  return selectedIndices.length > 0 || defaultsChanged || altChanged;
}

async function main() {
  try {
    if (options.help) {
      printHelp();
      return;
    }

    const type = options.type || (await chooseType());
    if (!Object.hasOwn(CONFIG, type)) {
      throw new Error(
        "Tipo desconocido. Usá event, exhibition o collection-item.",
      );
    }

    const records = await discoverRecords(type);
    const record = await chooseRecord(records);

    if (!(await pathExists(record.mediaDirectory))) {
      throw new Error(
        `No existe la carpeta multimedia: ${record.mediaDirectory}`,
      );
    }

    const manifest = await loadManifest(record.manifestPath);
    const changed = await editAssets(manifest.assets, type);

    if (!changed) {
      await logger.info("Manifiesto sin cambios", {
        type,
        directory: record.relativeDirectory,
        assetCount: manifest.assets.length,
      });
      console.log("\nNo hubo cambios. No se modificó publish.json.");
      return;
    }

    await writeJsonAtomic(record.manifestPath, manifest);
    await logger.success("Manifiesto actualizado", {
      type,
      directory: record.relativeDirectory,
      manifest: path.relative(PROJECT_ROOT, record.manifestPath),
      assetCount: manifest.assets.length,
    });
    console.log(
      `\nManifiesto actualizado: ${path.relative(PROJECT_ROOT, record.manifestPath)}`,
    );
    console.log(`Total de archivos: ${manifest.assets.length}`);
    console.log(
      "Próximo paso: ejecutar content:sync -- --dry-run para validar la publicación.",
    );
  } finally {
    rl.close();
  }
}

runWithLogging(logger, main).catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exitCode = 1;
});
