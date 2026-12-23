#!/usr/bin/env node

/**
 * Genera posters para los videos registrados en publish.json.
 *
 * - Recorre los publish.json de media-library/.
 * - Extrae un fotograma con FFmpeg para cada video que todavía no tenga poster.
 * - Guarda las imágenes en posters/ dentro de cada registro multimedia.
 * - Actualiza publish.json con la ruta relativa del poster.
 * - No modifica los videos originales ni files.txt.
 *
 * Uso:
 *   node scripts/generate-video-posters.mjs
 *   node scripts/generate-video-posters.mjs --dry-run
 *   node scripts/generate-video-posters.mjs --at 0.8
 *   node scripts/generate-video-posters.mjs --help
 *
 * Requiere FFmpeg instalado y disponible en PATH.
 */

import {
  lstat,
  mkdir,
  readdir,
  readFile,
  rename,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import {
  MEDIA_EXTENSIONS,
  MEDIA_POSTER_FOLDERS,
  ROOT_FOLDER_NAMES,
} from "./config/create-content.config.mjs";
import { createLogger, runWithLogging } from "./lib/logger.mjs";

const execFileAsync = promisify(execFile);
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, "..");
const MEDIA_ROOT = path.join(PROJECT_ROOT, ROOT_FOLDER_NAMES.media);
const POSTER_FOLDER = MEDIA_POSTER_FOLDERS[0];
const DEFAULT_TIMESTAMP = 1;
const logger = createLogger("generate-video-posters");

function parseArguments(argv) {
  const parsed = {};

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "-h") {
      parsed.help = true;
      continue;
    }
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
const isDryRun = options["dry-run"] === true;
const showHelp = options.help === true || options.h === true;
const timestamp =
  options.at === undefined ? DEFAULT_TIMESTAMP : Number(options.at);

function printHelp() {
  console.log(`
Generador de posters de video - Museo Tito Pomponi

Uso:
  node scripts/generate-video-posters.mjs
  node scripts/generate-video-posters.mjs --dry-run
  node scripts/generate-video-posters.mjs --at 0.8

Opciones:
  --dry-run   Muestra los posters que se generarían sin crear archivos ni modificar manifiestos.
  --at        Segundo del video del que se extrae el fotograma (predeterminado: 0.5).
  --help      Muestra esta ayuda.

Los posters se guardan en ${POSTER_FOLDER ?? "posters"}/ dentro de cada registro.
Los videos que ya tengan un poster existente no se modifican.
`);
}

function isPathInside(parent, candidate) {
  const relative = path.relative(parent, candidate);

  return (
    relative === "" ||
    (relative !== ".." &&
      !relative.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relative))
  );
}

function validateRelativePath(relativePath, context) {
  if (
    typeof relativePath !== "string" ||
    !relativePath.trim() ||
    relativePath.includes("\\") ||
    path.posix.isAbsolute(relativePath)
  ) {
    throw new Error(
      `${context}: se esperaba una ruta relativa con separadores '/'.`,
    );
  }

  const segments = relativePath.split("/");

  if (
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    throw new Error(
      `${context}: la ruta '${relativePath}' contiene segmentos no permitidos.`,
    );
  }

  return segments;
}

/**
 * Comprueba cada segmento con lstat para no seguir enlaces simbólicos.
 * Devuelve false si algún segmento no existe.
 */
async function isRegularFileWithoutSymlinks(rootDirectory, relativePath) {
  const segments = validateRelativePath(relativePath, "Ruta multimedia");
  let currentPath = rootDirectory;

  for (let index = 0; index < segments.length; index += 1) {
    currentPath = path.join(currentPath, segments[index]);

    let info;
    try {
      info = await lstat(currentPath);
    } catch (error) {
      if (error?.code === "ENOENT") return false;
      throw error;
    }

    if (info.isSymbolicLink()) {
      throw new Error(`No se permiten enlaces simbólicos: ${relativePath}`);
    }

    const isLastSegment = index === segments.length - 1;
    if (isLastSegment ? !info.isFile() : !info.isDirectory()) {
      throw new Error(`La ruta no apunta a un archivo normal: ${relativePath}`);
    }
  }

  return true;
}

async function ensureDirectoryWithoutSymlinks(
  rootDirectory,
  relativeDirectory,
) {
  const segments = relativeDirectory ? relativeDirectory.split("/") : [];
  let currentPath = rootDirectory;

  for (const segment of segments) {
    currentPath = path.join(currentPath, segment);

    try {
      const info = await lstat(currentPath);
      if (info.isSymbolicLink() || !info.isDirectory()) {
        throw new Error(
          `La ruta de salida no es un directorio normal: ${currentPath}`,
        );
      }
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
      await mkdir(currentPath);
    }
  }

  return currentPath;
}

async function findPublishManifests(rootDirectory) {
  const manifests = [];

  async function walk(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) =>
      a.name.localeCompare(b.name, "es", {
        sensitivity: "base",
        numeric: true,
      }),
    );

    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;

      const entryPath = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) continue;

      if (entry.isFile() && entry.name === "publish.json") {
        manifests.push(entryPath);
        continue;
      }

      if (entry.isDirectory()) {
        await walk(entryPath);
      }
    }
  }

  await walk(rootDirectory);
  return manifests;
}

async function readManifest(manifestPath) {
  const raw = await readFile(manifestPath, "utf8");

  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`JSON inválido en ${manifestPath}: ${error.message}`);
  }
}

async function writeManifestAtomic(manifestPath, manifest) {
  const temporaryPath = `${manifestPath}.${process.pid}.tmp`;

  try {
    await writeFile(
      temporaryPath,
      `${JSON.stringify(manifest, null, 2)}\n`,
      "utf8",
    );
    await rename(temporaryPath, manifestPath);
  } catch (error) {
    try {
      await unlink(temporaryPath);
    } catch {
      // No hay un archivo temporal que limpiar, o ya fue eliminado.
    }
    throw error;
  }
}

function getPosterRelativePath(videoRelativePath) {
  const segments = validateRelativePath(videoRelativePath, "Archivo de video");

  if (segments[0] !== "videos" || segments.length < 2) {
    throw new Error(
      `El video '${videoRelativePath}' debe estar dentro de la carpeta videos/.`,
    );
  }

  const pathInsideVideos = path.posix.relative("videos", videoRelativePath);
  const parsed = path.posix.parse(pathInsideVideos);
  const posterRelativePath = path.posix.join(
    POSTER_FOLDER,
    parsed.dir,
    `${parsed.name}.jpg`,
  );

  validateRelativePath(posterRelativePath, "Poster generado");
  return posterRelativePath;
}

async function checkFfmpeg() {
  try {
    await execFileAsync("ffmpeg", ["-version"], {
      windowsHide: true,
      maxBuffer: 1024 * 1024,
    });
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw new Error(
        "No se encontró FFmpeg. Instalalo y asegurate de que ffmpeg esté disponible en PATH.",
      );
    }
    throw new Error(`No se pudo ejecutar FFmpeg: ${error.message}`);
  }
}

async function extractVideoFrame(videoPath, outputPath, seconds) {
  const timestamps = seconds > 0 ? [seconds, 0] : [0];
  const failures = [];

  for (const currentTimestamp of timestamps) {
    try {
      await unlink(outputPath).catch(() => {});

      await execFileAsync(
        "ffmpeg",
        [
          "-hide_banner",
          "-loglevel",
          "error",
          "-nostdin",
          "-y",
          "-ss",
          String(currentTimestamp),
          "-i",
          videoPath,
          "-frames:v",
          "1",
          "-q:v",
          "3",
          outputPath,
        ],
        {
          windowsHide: true,
          maxBuffer: 2 * 1024 * 1024,
        },
      );

      const outputInfo = await lstat(outputPath);
      if (!outputInfo.isFile() || outputInfo.size === 0) {
        throw new Error("FFmpeg no generó una imagen válida.");
      }

      return currentTimestamp;
    } catch (error) {
      failures.push(
        `segundo ${currentTimestamp}: ${error.stderr || error.message}`,
      );
    }
  }

  throw new Error(`No se pudo extraer un fotograma. ${failures.join(" | ")}`);
}

async function processManifest(manifestPath, stats) {
  const recordDirectory = path.dirname(manifestPath);
  const relativeRecord = path.relative(MEDIA_ROOT, recordDirectory);
  const manifest = await readManifest(manifestPath);

  if (
    !manifest ||
    typeof manifest !== "object" ||
    Array.isArray(manifest) ||
    !Array.isArray(manifest.assets)
  ) {
    stats.warnings += 1;
    console.warn(`  Manifiesto ignorado (formato no válido): ${manifestPath}`);
    return;
  }

  let manifestChanged = false;

  for (const asset of manifest.assets) {
    if (!asset || typeof asset !== "object" || asset.type !== "video") continue;

    stats.videosFound += 1;

    let videoSegments;
    try {
      videoSegments = validateRelativePath(
        asset.file,
        `Video en ${manifestPath}`,
      );
    } catch (error) {
      stats.warnings += 1;
      console.warn(`  Aviso: ${error.message}`);
      continue;
    }

    const extension = path.posix.extname(asset.file).toLowerCase();
    if (!MEDIA_EXTENSIONS.video.has(extension)) {
      stats.warnings += 1;
      console.warn(`  Video omitido por extensión no admitida: ${asset.file}`);
      continue;
    }

    if (videoSegments[0] !== "videos") {
      stats.warnings += 1;
      console.warn(
        `  Video omitido: '${asset.file}' no está dentro de videos/.`,
      );
      continue;
    }

    let sourceExists;
    try {
      sourceExists = await isRegularFileWithoutSymlinks(
        recordDirectory,
        asset.file,
      );
    } catch (error) {
      stats.warnings += 1;
      console.warn(`  Aviso: ${error.message}`);
      continue;
    }

    if (!sourceExists) {
      stats.warnings += 1;
      console.warn(
        `  Video no encontrado: ${path.join(relativeRecord, asset.file)}`,
      );
      continue;
    }

    // Si el poster declarado ya existe, se conserva sin modificarlo.
    if (typeof asset.poster === "string" && asset.poster.trim()) {
      try {
        const posterExists = await isRegularFileWithoutSymlinks(
          recordDirectory,
          asset.poster,
        );

        if (posterExists) {
          stats.existingPosters += 1;
          continue;
        }

        stats.warnings += 1;
        console.warn(
          `  Poster declarado pero inexistente; no se reemplaza automáticamente: ${path.join(relativeRecord, asset.poster)}`,
        );
        continue;
      } catch (error) {
        stats.warnings += 1;
        console.warn(`  Poster no válido para ${asset.file}: ${error.message}`);
        continue;
      }
    }

    let posterRelativePath;
    try {
      posterRelativePath = getPosterRelativePath(asset.file);
    } catch (error) {
      stats.warnings += 1;
      console.warn(`  Aviso: ${error.message}`);
      continue;
    }

    const posterExists = await isRegularFileWithoutSymlinks(
      recordDirectory,
      posterRelativePath,
    ).catch((error) => {
      if (error?.code === "ENOENT") return false;
      throw error;
    });

    if (isDryRun) {
      console.log(
        `  [dry-run] ${path.join(relativeRecord, asset.file)} -> ${path.join(relativeRecord, posterRelativePath)}${posterExists ? " (ya existe; se reutilizaría)" : ""}`,
      );
      stats.postersPlanned += 1;
      continue;
    }

    if (!posterExists) {
      const posterDirectory = path.posix.dirname(posterRelativePath);
      await ensureDirectoryWithoutSymlinks(recordDirectory, posterDirectory);

      const posterPath = path.join(
        recordDirectory,
        ...posterRelativePath.split("/"),
      );
      const temporaryPosterPath = `${posterPath}.${process.pid}.tmp.jpg`;

      try {
        const extractedAt = await extractVideoFrame(
          path.join(recordDirectory, ...asset.file.split("/")),
          temporaryPosterPath,
          timestamp,
        );
        await rename(temporaryPosterPath, posterPath);
        console.log(
          `  Poster generado (${extractedAt}s): ${path.join(relativeRecord, posterRelativePath)}`,
        );
        stats.postersGenerated += 1;
      } catch (error) {
        await unlink(temporaryPosterPath).catch(() => {});
        stats.failures += 1;
        console.error(`  Error en ${asset.file}: ${error.message}`);
        continue;
      }
    } else {
      stats.postersReused += 1;
      console.log(`  Poster existente reutilizado: ${posterRelativePath}`);
    }

    asset.poster = posterRelativePath;
    manifestChanged = true;
  }

  if (manifestChanged && !isDryRun) {
    await writeManifestAtomic(manifestPath, manifest);
    stats.manifestsUpdated += 1;
    console.log(
      `  Manifiesto actualizado: ${path.join(relativeRecord, "publish.json")}`,
    );
  }
}

async function main() {
  if (showHelp) {
    printHelp();
    return;
  }

  if (!POSTER_FOLDER || MEDIA_POSTER_FOLDERS.length === 0) {
    throw new Error(
      "MEDIA_POSTER_FOLDERS debe contener al menos una carpeta, por ejemplo ['posters'].",
    );
  }

  if (!Number.isFinite(timestamp) || timestamp < 0) {
    throw new Error(
      "--at debe ser un número de segundos igual o mayor que cero.",
    );
  }

  const mediaRootInfo = await lstat(MEDIA_ROOT).catch((error) => {
    if (error?.code === "ENOENT") {
      throw new Error(`No se encontró la carpeta multimedia: ${MEDIA_ROOT}`);
    }
    throw error;
  });

  if (mediaRootInfo.isSymbolicLink() || !mediaRootInfo.isDirectory()) {
    throw new Error(
      `La ruta multimedia no es una carpeta normal: ${MEDIA_ROOT}`,
    );
  }

  console.log("Museo Tito Pomponi - generación de posters de video");
  console.log(
    isDryRun ? "Modo: simulación (--dry-run)\n" : "Modo: escritura\n",
  );

  const manifests = await findPublishManifests(MEDIA_ROOT);
  if (manifests.length === 0) {
    console.log("No se encontraron archivos publish.json en media-library/.");
    return;
  }

  if (!isDryRun) await checkFfmpeg();

  const stats = {
    manifestsFound: manifests.length,
    manifestsUpdated: 0,
    videosFound: 0,
    existingPosters: 0,
    postersPlanned: 0,
    postersGenerated: 0,
    postersReused: 0,
    failures: 0,
    warnings: 0,
  };

  for (const manifestPath of manifests) {
    console.log(
      `\nRegistro: ${path.relative(MEDIA_ROOT, path.dirname(manifestPath))}`,
    );

    try {
      await processManifest(manifestPath, stats);
    } catch (error) {
      stats.failures += 1;
      console.error(`  Error procesando ${manifestPath}: ${error.message}`);
    }
  }

  console.log("\nResumen");
  console.log("────────────────────────────");
  console.log(`Manifiestos encontrados: ${stats.manifestsFound}`);
  console.log(`Videos encontrados: ${stats.videosFound}`);
  console.log(`Posters ya declarados y existentes: ${stats.existingPosters}`);

  if (isDryRun) {
    console.log(
      `Posters que se generarían o registrarían: ${stats.postersPlanned}`,
    );
    console.log("No se modificó ningún archivo.");
  } else {
    console.log(`Posters generados: ${stats.postersGenerated}`);
    console.log(`Posters existentes reutilizados: ${stats.postersReused}`);
    console.log(`Manifiestos actualizados: ${stats.manifestsUpdated}`);
  }

  console.log(`Advertencias: ${stats.warnings}`);
  console.log(`Errores: ${stats.failures}`);

  await logger.info("Generación de posters finalizada", stats);

  if (stats.failures > 0) process.exitCode = 1;
}

runWithLogging(logger, main).catch((error) => {
  console.error(`\nError inesperado: ${error.message}`);
  process.exitCode = 1;
});
