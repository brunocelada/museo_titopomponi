import type { PublicationStatus } from "./content";

export interface Collection {
  id: string;
  slug: string;
  code?: string;

  publicationStatus: PublicationStatus;

  title: string;
  description?: string;

  // Identifies the collection item used as its main cover.
  coverItemId?: string;

  // IDs of the individual items belonging to this collection.
  itemIds: string[];
}
