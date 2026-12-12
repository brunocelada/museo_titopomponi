import type { MediaAsset } from "./media";
import type { PublicationStatus } from "./content";

export type CollectionItemType =
  | "artwork"
  | "photograph"
  | "video"
  | "document"
  | "audio"
  | "object"
  | "other";

export interface CollectionItem {
  id: string;
  slug: string;
  code?: string;
  publicationStatus: PublicationStatus;
  title: string;
  description: string;
  type: CollectionItemType;
  category: string;
  date?: string;
  media?: MediaAsset[];
  relatedExhibitionIds?: string[];
  relatedEventIds?: string[];
}
