const vercelProductionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const siteUrl = (
  process.env.SITE_URL ??
  (vercelProductionHost
    ? `https://${vercelProductionHost}`
    : "http://localhost:3000")
).replace(/\/+$/, "");

export const isPreviewDeployment =
  process.env.VERCEL_ENV === "preview";