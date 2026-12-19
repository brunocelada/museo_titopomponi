import type { MediaAsset } from "./media";
import type { PublicationStatus } from "./content";

export type EventStatus = "upcoming" | "past" | "cancelled";

export type EventWeekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export interface EventRecurrence {
  frequency: "weekly";
  daysOfWeek: EventWeekday[];
  until?: string;
}

export interface Event {
  id: string;
  slug: string;
  code?: string;
  publicationStatus: PublicationStatus;
  title: string;
  description: string;
  coverImage?: Extract<MediaAsset, { type: "image" }>;
  media?: MediaAsset[];

  /**
   * Fecha del evento puntual o fecha desde la que comienza
   * la vigencia de una actividad recurrente.
   */
  date: string;
  /**
   * Fecha final de un evento puntual de varios días.
   * No se utiliza junto con recurrence.
   */
  endDate?: string;
  /** Configuración opcional de recurrencia semanal. */
  recurrence?: EventRecurrence;

  startTime?: string;
  endTime?: string;
  status: EventStatus;
  location?: string;
  relatedCollectionItemIds?: string[];
  relatedExhibitionIds?: string[];
}
