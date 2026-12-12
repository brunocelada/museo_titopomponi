import eventsData from "./generated/events.json";
import type { Event } from "@/types/event";

export const events = eventsData as Event[];
