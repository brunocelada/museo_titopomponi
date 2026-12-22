import type { MediaAsset } from "./media";
import type { PublicationStatus } from "./content";
import taxonomy from "@/config/collection-item-taxonomy.json";

export type CollectionItemType = keyof typeof taxonomy.types;

export type CollectionItemCategory = keyof typeof taxonomy.categories;

export interface CollectionItem {
  id: string;
  slug: string;
  code?: string;
  publicationStatus: PublicationStatus;
  title: string;
  description: string;
  type: CollectionItemType;
  category: CollectionItemCategory;
  date?: string;
  media?: MediaAsset[];
  relatedExhibitionIds?: string[];
  relatedEventIds?: string[];
}
