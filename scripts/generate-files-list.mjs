#!/usr/bin/env node

/**
 * Generador de files.txt para el Museo Tito Pomponi.
 *
 * Pregunta por la ruta absoluta de una carpeta multimedia, recorre sus
 * subcarpetas admitidas y crea files.txt en la carpeta seleccionada.
 *
 * Las rutas se escriben de forma relativa, con separadores '/', y sin una
 * barra inicial. Este formato es compatible con create-content.mjs.
 *
 * Uso:
 *   node scripts/generate-files-list.mjs
 */

import { lstat, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { EOL } from "node:os";
import { createLogger, runWithLogging } from "./lib/logger.mjs";

const FILE_LIST_NAME = "files.txt";
const logger = createLogger("generate-files-list");

// Deben coincidir con las carpetas y extensiones admitidas por create-content.mjs.
const MEDIA_FOLDERS = ["cover", "images", "videos", "audios", "documents"];

const MEDIA_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".avif",
  ".gif",
  ".mp4",
  ".webm",
  ".ogv",
  ".mov",
  ".mp3",
  ".wav",
  ".ogg",
  ".m4a",
  ".aac",
  ".flac",
  ".pdf",
  ".doc",
  ".docx",
  ".odt",
  ".txt",
  ".rtf",
]);

const IGNORED_NAMES = new Set([
  FILE_LIST_NAME.toLowerCase(),
  ".ds_store",
  "thumbs.db",
  "desktop.ini",
]);

const rl = createInterface({ input, output });

function toPosixPath(value) {
  return value.split(path.sep).join("/");
}

function cleanPathInput(value) {
  let cleaned = value.trim();

  // Permite pegar una ruta copiada desde el Explorador de Windows entre comillas.
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  return cleaned;
}

async function askForDirectory() {
  while (true) {
    const answer = await rl.question(
      "Pegá la ruta absoluta de la carpeta multimedia: ",
    );
    const folderPath = cleanPathInput(answer);

    if (!folderPath) {
      console.log("La ruta no puede estar vacía.\n");
      continue;
    }

    if (!path.isAbsolute(folderPath)) {
      console.log("La ruta debe ser absoluta. Ejemplo: C:\\Museo\\evento\n");
      continue;
    }

    const resolvedPath = path.resolve(folderPath);

    let info;
    try {
      info = await lstat(resolvedPath);
    } catch (error) {
      if (error?.code === "ENOENT") {
        console.log(
          "No existe una carpeta con esa ruta. Revisá la dirección.\n",
        );
        continue;
      }
      throw error;
    }

    if (info.isSymbolicLink() || !info.isDirectory()) {
      console.log("La ruta indicada no es una carpeta normal.\n");
      continue;
    }

    return resolvedPath;
  }
}

async function collectFiles(rootDirectory) {
  const files = [];
  const skipped = [];
  const skippedFolders = [];

  async function walk(currentDirectory, topFolder) {
    const entries = await readdir(currentDirectory, { withFileTypes: true });
    entries.sort((a, b) =>
      a.name.localeCompare(b.name, "es", {
        sensitivity: "base",
        numeric: true,
      }),
    );

    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      if (IGNORED_NAMES.has(entry.name.toLowerCase())) continue;

      const fullPath = path.join(currentDirectory, entry.name);

      // No se siguen enlaces simbólicos para evitar salir de la carpeta elegida.
      if (entry.isSymbolicLink()) {
        skipped.push(toPosixPath(path.relative(rootDirectory, fullPath)));
        continue;
      }

      if (entry.isDirectory()) {
        await walk(fullPath, topFolder);
        continue;
      }

      if (!entry.isFile()) continue;

      const relativePath = toPosixPath(path.relative(rootDirectory, fullPath));
      const extension = path.extname(entry.name).toLowerCase();

      if (!MEDIA_EXTENSIONS.has(extension)) {
        skipped.push(relativePath);
        continue;
      }

      // create-content.mjs solo admite archivos dentro de estas carpetas.
      files.push(relativePath);
    }
  }

  for (const folderName of MEDIA_FOLDERS) {
    const folderPath = path.join(rootDirectory, folderName);

    let folderInfo;
    try {
      folderInfo = await lstat(folderPath);
    } catch (error) {
      if (error?.code === "ENOENT") continue;
      throw error;
    }

    if (folderInfo.isSymbolicLink() || !folderInfo.isDirectory()) {
      skippedFolders.push(folderName);
      continue;
    }

    await walk(folderPath, folderName);
  }

  files.sort((a, b) =>
    a.localeCompare(b, "es", { sensitivity: "base", numeric: true }),
  );

  return { files, skipped, skippedFolders };
}

async function confirmOverwrite(filePath) {
  try {
    const info = await lstat(filePath);

    if (info.isSymbolicLink() || !info.isFile()) {
      throw new Error(
        `${FILE_LIST_NAME} ya existe, pero no es un archivo normal. No se sobrescribirá.`,
      );
    }

    const answer = (
      await rl.question(
        `${FILE_LIST_NAME} ya existe. ¿Querés reemplazarlo? (s/N): `,
      )
    )
      .trim()
      .toLowerCase();

    return ["s", "si", "sí", "y", "yes"].includes(answer);
  } catch (error) {
    if (error?.code === "ENOENT") return true;
    throw error;
  }
}

async function main() {
  try {
    console.log("Museo Tito Pomponi - generador de files.txt\n");

    const rootDirectory = await askForDirectory();
    const { files, skipped, skippedFolders } =
      await collectFiles(rootDirectory);

    await logger.info("Recorrido multimedia completado", {
      directory: path.basename(rootDirectory),
      compatibleFiles: files.length,
      skippedItems: skipped.length,
      skippedFolders: skippedFolders.length,
    });

    console.log(`\nCarpeta seleccionada: ${rootDirectory}`);
    console.log(`Archivos multimedia compatibles encontrados: ${files.length}`);

    if (files.length === 0) {
      await logger.warn("No se encontraron archivos multimedia compatibles", {
        directory: path.basename(rootDirectory),
      });
      console.log(
        "No se encontraron archivos compatibles dentro de cover/, images/, videos/, audios/ o documents/.",
      );
      console.log("No se creó ni modificó files.txt.");
      return;
    }

    console.log("\nArchivos que se incluirán:");
    files.forEach((file, index) => {
      console.log(`  ${String(index + 1).padStart(3, " ")}. ${file}`);
    });

    if (skippedFolders.length > 0) {
      console.log(
        `\nCarpetas omitidas por ser enlaces simbólicos o no ser directorios: ${skippedFolders.join(", ")}`,
      );
    }

    if (skipped.length > 0) {
      console.log(`\nElementos omitidos (${skipped.length}):`);
      for (const item of skipped) console.log(`  - ${item}`);
      console.log(
        "Se omitieron extensiones no admitidas y enlaces simbólicos.",
      );
    }

    const outputPath = path.join(rootDirectory, FILE_LIST_NAME);
    const shouldWrite = await confirmOverwrite(outputPath);

    if (!shouldWrite) {
      await logger.info("Generación cancelada por el usuario", {
        directory: path.basename(rootDirectory),
      });
      console.log("\nOperación cancelada. No se modificó files.txt.");
      return;
    }

    const contents = `${files.join(EOL)}${EOL}`;
    await writeFile(outputPath, contents, {
      encoding: "utf8",
      flag: "w",
    });

    await logger.success("files.txt generado", {
      directory: path.basename(rootDirectory),
      fileName: FILE_LIST_NAME,
      writtenPaths: files.length,
      skippedItems: skipped.length,
    });

    console.log(`\n${FILE_LIST_NAME} se generó correctamente.`);
    console.log(`Ubicación: ${outputPath}`);
    console.log(`Total de rutas escritas: ${files.length}`);
    console.log("Las rutas son relativas a la carpeta seleccionada.");
  } finally {
    rl.close();
  }
}

runWithLogging(logger, main).catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exitCode = 1;
});
