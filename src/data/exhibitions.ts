import exhibitionsData from "./generated/exhibitions.json";
import type { Exhibition } from "@/types/exhibition";

export const exhibitions = exhibitionsData as Exhibition[];
