import "server-only";

import { isIP } from "node:net";

export interface ClientIpResult {
  ip: string;
  bypassed: boolean;
}

interface LocalhostResult {
  isLocalhost: boolean;
  ip: string;
}

function getLocalhostInfo(request: Request): LocalhostResult {
  const hostname = new URL(request.url).hostname
    .replace(/^\[|\]$/g, "")
    .toLowerCase();

  if (hostname === "localhost" || hostname === "localhost.localdomain") {
    return {
      isLocalhost: true,
      ip: "127.0.0.1",
    };
  }

  if (hostname === "::1") {
    return {
      isLocalhost: true,
      ip: "::1",
    };
  }

  if (/^127(?:\.\d{1,3}){3}$/.test(hostname) && isIP(hostname) === 4) {
    return {
      isLocalhost: true,
      ip: "127.0.0.1",
    };
  }

  return {
    isLocalhost: false,
    ip: "",
  };
}

/**
 * Identifica la IP del visitante.
 *
 * En producción solo confía en un encabezado explícitamente configurado.
 * No interpreta cadenas de IP separadas por comas, ya que podrían contener
 * valores introducidos por el cliente.
 */
export function resolveClientIp(request: Request): ClientIpResult {
  const localhost = getLocalhostInfo(request);

  if (localhost.isLocalhost) {
    const bypassEnabled =
      process.env.NODE_ENV === "development" &&
      process.env.RATE_LIMIT_BYPASS_LOCALHOST === "true";

    return {
      ip: localhost.ip,
      bypassed: bypassEnabled,
    };
  }

  const headerName = process.env.RATE_LIMIT_IP_HEADER?.trim().toLowerCase();

  if (!headerName || !/^[a-z0-9-]+$/.test(headerName)) {
    throw new Error(
      "RATE_LIMIT_IP_HEADER debe configurarse con un encabezado confiable del proveedor de hosting.",
    );
  }

  const rawIp = request.headers.get(headerName)?.trim();

  if (!rawIp || rawIp.includes(",")) {
    throw new Error(
      `No se pudo obtener una IP válida desde el encabezado ${headerName}.`,
    );
  }

  if (isIP(rawIp) === 0) {
    throw new Error("El proveedor devolvió una dirección IP no válida.");
  }

  return {
    ip: rawIp,
    bypassed: false,
  };
}
