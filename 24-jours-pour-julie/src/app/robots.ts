import type { MetadataRoute } from "next";

/** Application privée : aucune indexation. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
