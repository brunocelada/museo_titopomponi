import type { MediaAsset } from "./media";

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
  code: string;
  title: string;
  description: string;
  type: CollectionItemType;
  category: string;
  date?: string;
  media?: MediaAsset[];
  relatedExhibitionIds?: string[];
  relatedEventIds?: string[];
}
