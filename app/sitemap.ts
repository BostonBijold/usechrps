import type { MetadataRoute } from "next";
import { SOLUTIONS } from "@/lib/solutions";
import { RESOURCES } from "@/lib/resources";
import { canonicalUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPaths = [
    "",
    "/how-it-works",
    "/features",
    "/solutions",
    "/store",
    "/signup",
    "/about",
    "/contact",
    "/resources",
    "/for-multi-unit-operators",
    "/compare",
    "/compare/jolt-alternative",
    "/time-tracking",
    "/pricing",
    "/terms",
  ];

  const resourcePaths = RESOURCES.map((r) => `/resources/${r.slug}`);
  const solutionPaths = SOLUTIONS.map((s) => `/solutions/${s.slug}`);

  return [...staticPaths, ...resourcePaths, ...solutionPaths].map((path) => ({
    url: canonicalUrl(path),
    lastModified: new Date(),
  }));
}
