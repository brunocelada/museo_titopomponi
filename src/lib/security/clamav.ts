import "server-only";

import { createConnection, type Socket } from "node:net";

export type ClamAVScanResult =
  { status: "clean" } | { status: "infected"; signature: string };

export class ClamAVUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClamAVUnavailableError";
  }
}

const CHUNK_SIZE = 64 * 1024;
const MAX_RESPONSE_SIZE = 4096;

function getClamAVConfig() {
  const host = process.env.CLAMAV_HOST?.trim();

  const port = Number(process.env.CLAMAV_PORT?.trim() || "3310");

  const timeoutMs = Number(process.env.CLAMAV_TIMEOUT_MS?.trim() || "60000");

  if (
    !host ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 1000
  ) {
    throw new ClamAVUnavailableError(
      "La configuración de ClamAV no es válida.",
    );
  }

  return { host, port, timeoutMs };
}

function writeSocket(socket: Socket, data: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.write(data, (error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

export async function scanBufferWithClamAV(
  buffer: Buffer,
): Promise<ClamAVScanResult> {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("No se puede analizar un archivo vacío.");
  }

  const { host, port, timeoutMs } = getClamAVConfig();

  return new Promise((resolve, reject) => {
    const socket = createConnection({ host, port });

    let response = Buffer.alloc(0);
    let settled = false;

    const timeout = setTimeout(() => {
      finishError(
        new ClamAVUnavailableError(
          "ClamAV superó el tiempo máximo de análisis.",
        ),
      );
    }, timeoutMs);

    function cleanup() {
      clearTimeout(timeout);
      socket.destroy();
    }

    function finishError(error: Error) {
      if (settled) return;

      settled = true;
      cleanup();
      reject(error);
    }

    function finishResult(result: ClamAVScanResult) {
      if (settled) return;

      settled = true;
      cleanup();
      resolve(result);
    }

    socket.on("data", (chunk: Buffer) => {
      if (settled) return;

      if (response.length + chunk.length > MAX_RESPONSE_SIZE) {
        finishError(
          new ClamAVUnavailableError(
            "La respuesta de ClamAV superó el tamaño permitido.",
          ),
        );

        return;
      }

      response = Buffer.concat([response, chunk]);
    });

    socket.once("error", () => {
      finishError(
        new ClamAVUnavailableError(
          "No se pudo establecer comunicación con ClamAV.",
        ),
      );
    });

    socket.once("end", () => {
      const message = response.toString("utf8").replace(/\0/g, "").trim();

      const infectedMatch = message.match(/:\s*(.+?)\s+FOUND$/i);

      if (infectedMatch) {
        finishResult({
          status: "infected",
          signature: infectedMatch[1],
        });

        return;
      }

      if (/\bOK$/i.test(message)) {
        finishResult({ status: "clean" });
        return;
      }

      finishError(
        new ClamAVUnavailableError("ClamAV devolvió una respuesta inesperada."),
      );
    });

    socket.once("connect", async () => {
      try {
        // Iniciar el protocolo INSTREAM.
        await writeSocket(socket, Buffer.from("zINSTREAM\0", "ascii"));

        // Transmitir el contenido en bloques de 64 KiB.
        for (let offset = 0; offset < buffer.length; offset += CHUNK_SIZE) {
          const chunk = buffer.subarray(
            offset,
            Math.min(offset + CHUNK_SIZE, buffer.length),
          );

          const header = Buffer.allocUnsafe(4);
          header.writeUInt32BE(chunk.length, 0);

          await writeSocket(socket, Buffer.concat([header, chunk]));
        }

        // Finalizar la transmisión con un bloque de longitud cero.
        socket.end(Buffer.alloc(4));
      } catch {
        finishError(
          new ClamAVUnavailableError(
            "No se pudo transmitir el archivo a ClamAV.",
          ),
        );
      }
    });
  });
}
