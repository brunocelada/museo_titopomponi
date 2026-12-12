import type { MediaAsset } from "./media";
import type { PublicationStatus } from "./content";

export type ExhibitionStatus = "upcoming" | "current" | "past";

export interface Exhibition {
  id: string;
  slug: string;
  code?: string;
  publicationStatus: PublicationStatus;
  title: string;
  description: string;
  coverImage?: Extract<MediaAsset, { type: "image" }>;
  media?: MediaAsset[];
  startDate: string;
  endDate?: string;
  status: ExhibitionStatus;
  location?: string;
  relatedCollectionItemIds?: string[];
}
