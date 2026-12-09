import type { MediaAsset } from "./media";

export type EventStatus = "upcoming" | "past" | "cancelled";

export interface Event {
  id: string;
  code: string;
  title: string;
  description: string;
  coverImage?: Extract<MediaAsset, { type: "image" }>;
  date: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  status: EventStatus;
  location?: string;
  relatedCollectionItemIds?: string[];
  relatedExhibitionIds?: string[];
}
