import { fileTypeFromBuffer } from "file-type";
import { extname } from "node:path";

const EXPECTED_EXTENSIONS: Record<string, string[]> = {
  ".jpg": ["jpg"],
  ".jpeg": ["jpg"],
  ".png": ["png"],
  ".webp": ["webp"],
  ".avif": ["avif"],
  ".gif": ["gif"],

  ".mp4": ["mp4"],
  ".webm": ["webm"],
  ".ogv": ["ogv"],
  ".mov": ["mov"],

  ".mp3": ["mp3"],
  ".wav": ["wav"],
  ".ogg": ["ogg"],
  ".m4a": ["m4a"],
  ".aac": ["aac"],
  ".flac": ["flac"],

  ".pdf": ["pdf"],
  ".docx": ["docx"],
  ".odt": ["odt"],
  ".xlsx": ["xlsx"],
  ".rtf": ["rtf"],
};

function isValidUtf8Text(buffer: Buffer): boolean {
  if (buffer.includes(0)) return false;

  try {
    const text = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(buffer);

    return text.trim().length > 0;
  } catch {
    return false;
  }
}

/**
 * Comprueba un documento Word antiguo (OLE Compound File).
 * file-type no identifica este formato por sí solo.
 */
function isLegacyWordDocument(buffer: Buffer): boolean {
  const oleHeader = Buffer.from("D0CF11E0A1B11AE1", "hex");

  const wordDocumentEntry = Buffer.from("WordDocument", "utf16le");

  return (
    buffer.subarray(0, 8).equals(oleHeader) &&
    buffer.includes(wordDocumentEntry)
  );
}

/**
 * Verifica que el contenido coincida con la extensión declarada.
 */
export async function verifyUploadedFileContent(
  originalName: string,
  buffer: Buffer,
): Promise<boolean> {
  if (!buffer.length) return false;

  const extension = extname(originalName).toLowerCase();

  // Formatos de texto: no tienen una firma binaria específica.
  if (extension === ".txt" || extension === ".csv") {
    return isValidUtf8Text(buffer);
  }

  // Formato binario antiguo de Microsoft Word.
  if (extension === ".doc") {
    return isLegacyWordDocument(buffer);
  }

  const expectedExtensions = EXPECTED_EXTENSIONS[extension];

  if (!expectedExtensions) return false;

  const detected = await fileTypeFromBuffer(buffer);

  if (!detected) return false;

  return expectedExtensions.includes(detected.ext);
}
