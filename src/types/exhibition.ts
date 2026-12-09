import type { MediaAsset } from "./media";

export type ExhibitionStatus = "upcoming" | "current" | "past";

export interface Exhibition {
  id: string;
  code: string;
  title: string;
  description: string;
  coverImage?: Extract<MediaAsset, { type: "image" }>;
  startDate: string;
  endDate?: string;
  status: ExhibitionStatus;
  location?: string;
  relatedCollectionItemIds?: string[];
}
