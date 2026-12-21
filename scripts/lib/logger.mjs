import { appendFile, mkdir, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MODULE_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(MODULE_DIRECTORY, "../..");
const LOG_DIRECTORY = path.join(PROJECT_ROOT, "logs");

const MAX_LOG_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ENTRY_CHARS = 3000;
const MAX_MESSAGE_CHARS = 500;
const MAX_DETAILS_CHARS = 1500;
const MAX_ERROR_STACK_CHARS = 1200;

function getLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function truncate(value, maxLength) {
  const text = String(value);
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}…[truncado]`;
}

function sanitizeDetails(details) {
  if (details === undefined) return undefined;

  let serialized;
  try {
    serialized = JSON.stringify(details);
  } catch {
    serialized = JSON.stringify(String(details));
  }

  if (!serialized || serialized.length <= MAX_DETAILS_CHARS) return details;

  return {
    truncated: true,
    preview: truncate(serialized, MAX_DETAILS_CHARS),
  };
}

async function resolveLogFilePath(date) {
  let part = 1;

  while (true) {
    const suffix = part === 1 ? "" : `-${String(part).padStart(2, "0")}`;
    const filePath = path.join(LOG_DIRECTORY, `museum-${date}${suffix}.log`);

    try {
      const fileInfo = await stat(filePath);
      if (fileInfo.size < MAX_LOG_FILE_BYTES) return filePath;
      part += 1;
    } catch (error) {
      if (error?.code === "ENOENT") return filePath;
      throw error;
    }
  }
}

export function createLogger(scriptName) {
  const runId = randomUUID();
  let pendingWrites = Promise.resolve();

  function write(level, message, details, error) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      script: scriptName,
      runId,
      message: truncate(message, MAX_MESSAGE_CHARS),
    };

    const payload = {};
    if (details !== undefined) payload.context = sanitizeDetails(details);

    if (error) {
      payload.error = {
        name: error.name ?? "Error",
        message: truncate(error.message ?? error, MAX_MESSAGE_CHARS),
        ...(error.code ? { code: error.code } : {}),
        ...(error.stack
          ? { stack: truncate(error.stack, MAX_ERROR_STACK_CHARS) }
          : {}),
      };
    }

    if (Object.keys(payload).length > 0) entry.details = payload;

    let line = JSON.stringify(entry);
    if (line.length > MAX_ENTRY_CHARS) {
      entry.details = { truncated: true };
      line = JSON.stringify(entry);
    }
    if (line.length > MAX_ENTRY_CHARS) {
      entry.message = truncate(entry.message, 200);
      line = JSON.stringify(entry);
    }

    pendingWrites = pendingWrites.then(async () => {
      try {
        await mkdir(LOG_DIRECTORY, { recursive: true });
        const filePath = await resolveLogFilePath(getLocalDate());
        await appendFile(filePath, `${line}\n`, "utf8");
      } catch (logError) {
        // Un problema al escribir el log no debe interrumpir la operación principal.
        console.warn(
          `[logs] No se pudo registrar un evento: ${logError.message}`,
        );
      }
    });

    return pendingWrites;
  }

  return Object.freeze({
    runId,
    info: (message, details) => write("INFO", message, details),
    success: (message, details) => write("SUCCESS", message, details),
    warn: (message, details) => write("WARN", message, details),
    error: (message, error, details) => write("ERROR", message, details, error),
  });
}

export async function runWithLogging(logger, task) {
  const startedAt = Date.now();
  const startLog = logger.info("Ejecución iniciada");

  try {
    // Inicia la tarea inmediatamente para que readline pueda registrar sus
    // listeners antes de que stdin pueda cerrarse (por ejemplo, en una tubería).
    const taskPromise = task();
    await startLog;
    await taskPromise;

    const failed = Number.isInteger(process.exitCode) && process.exitCode !== 0;
    const status = failed ? "failed" : "completed";
    const finish = failed ? logger.warn : logger.success;

    await finish("Ejecución finalizada", {
      status,
      durationMs: Date.now() - startedAt,
    });
  } catch (error) {
    await startLog;
    await logger.error("Ejecución interrumpida por un error", error, {
      durationMs: Date.now() - startedAt,
    });
    throw error;
  }
}
