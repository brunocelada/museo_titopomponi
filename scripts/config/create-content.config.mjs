import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const taxonomy = require("../../src/config/collection-item-taxonomy.json");

export const COLLECTION_ITEM_TAXONOMY = taxonomy;

export const COLLECTION_ITEM_TYPES = Object.keys(taxonomy.types);

export const COLLECTION_ITEM_CATEGORIES = Object.keys(taxonomy.categories);

export const ROOT_FOLDER_NAMES = {
  content: "content",
  media: "media-library",
  publicMedia: "public/media",
  generated: "src/data/generated",
};

export const FILE_LIST_NAME = "files.txt";

export const MEDIA_FOLDERS = [
  "cover",
  "images",
  "videos",
  "audios",
  "documents",
];

export const MEDIA_POSTER_FOLDERS = ["posters"];

export const MEDIA_EXTENSIONS = {
  image: new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif"]),
  video: new Set([".mp4", ".webm", ".ogv", ".mov"]),
  audio: new Set([".mp3", ".wav", ".ogg", ".m4a", ".aac", ".flac"]),
  document: new Set([
    ".pdf",
    ".doc",
    ".docx",
    ".odt",
    ".txt",
    ".rtf",
    ".xlsx",
    ".csv",
  ]),
};

export const ALL_ALLOWED_EXTENSIONS = new Set(
  Object.values(MEDIA_EXTENSIONS).flatMap((extensions) => [...extensions]),
);

/**
 * mediaKey indica dónde están los archivos originales.
 * contentKey indica dónde se guarda el descriptor.
 * Para CollectionItem se usa media-library/collections y content/collection-items.
 */
export const CONTENT_CONFIG = {
  event: {
    label: "Evento",
    pluralLabel: "eventos",
    contentKey: "events",
    mediaKey: "events",
    descriptor: "event.json",
    idPrefix: "evt",
    generatedFile: "events.json",
  },
  exhibition: {
    label: "Exposición",
    pluralLabel: "exposiciones",
    contentKey: "exhibitions",
    mediaKey: "exhibitions",
    descriptor: "exhibition.json",
    idPrefix: "exh",
    generatedFile: "exhibitions.json",
  },
  "collection-item": {
    label: "Elemento de colección",
    pluralLabel: "elementos de colección",
    contentKey: "collection-items",
    mediaKey: "collections",
    descriptor: "collection-item.json",
    idPrefix: "itm",
    generatedFile: "collection-items.json",
  },
  collection: {
    label: "Colección",
    pluralLabel: "colecciones",
    contentKey: "collections",
    mediaKey: null,
    descriptor: "collection.json",
    idPrefix: "col",
    generatedFile: "collections.json",
  },
};

export const WEEKDAY_OPTIONS = [
  { value: "monday", label: "lunes" },
  { value: "tuesday", label: "martes" },
  { value: "wednesday", label: "miércoles" },
  { value: "thursday", label: "jueves" },
  { value: "friday", label: "viernes" },
  { value: "saturday", label: "sábados" },
  { value: "sunday", label: "domingos" },
];

export const EVENT_WEEKDAYS = new Set(
  WEEKDAY_OPTIONS.map(({ value }) => value),
);
