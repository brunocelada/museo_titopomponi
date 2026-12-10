import type { MetadataRoute } from "next";
import { isPreviewDeployment, siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  if (isPreviewDeployment) {
    return [];
  }

  const publicRoutes = [
    "/",
    "/about",
    "/contact",
    "/events",
    "/exhibitions",
    "/collections",
  ];

  return publicRoutes.map((route) => ({
    url: `${siteUrl}${route}`,
  }));
}