import type { MetadataRoute } from "next";

import { isPreviewDeployment, siteUrl } from "@/lib/site";
import { events } from "@/data/events";

export default function sitemap(): MetadataRoute.Sitemap {
  // Prevent search engines from indexing preview deployments.
  if (isPreviewDeployment) {
    return [];
  }

  // Main public pages.
  const publicRoutes = [
    "/",
    "/about",
    "/contact",
    "/events",
    "/exhibitions",
    "/collections",
  ];

  const staticPages: MetadataRoute.Sitemap = publicRoutes.map((route) => ({
    url: `${siteUrl}${route}`,
  }));

  // Individual pages of published events.
  const eventPages: MetadataRoute.Sitemap = events
    .filter(
      (event) =>
        event.publicationStatus === "published" &&
        event.slug.trim() !== "",
    )
    .map((event) => ({
      url: `${siteUrl}/events/${event.slug}`,
    }));

  // Combine static pages and dynamic event pages.
  return [...staticPages, ...eventPages];
}