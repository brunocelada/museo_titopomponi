import type { MediaAsset } from "./media";
import type { PublicationStatus } from "./content";

export type EventStatus = "upcoming" | "past" | "cancelled";

export interface Event {
  id: string;
  slug: string;
  code?: string;
  publicationStatus: PublicationStatus;
  title: string;
  description: string;
  coverImage?: Extract<MediaAsset, { type: "image" }>;
  media?: MediaAsset[];
  date: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  status: EventStatus;
  location?: string;
  relatedCollectionItemIds?: string[];
  relatedExhibitionIds?: string[];
}
