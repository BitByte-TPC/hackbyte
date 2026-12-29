import type { MetadataRoute } from "next";
import { PAGE_TITLES, SITE, getPagePath } from "@/content/site";
import { SPONSORS, getSponsorPath } from "@/content/sponsors";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = (Object.keys(PAGE_TITLES) as (keyof typeof PAGE_TITLES)[]).map(getPagePath);
  const paths = ["/", ...pages, ...SPONSORS.map(getSponsorPath)];
  return paths.map((path) => ({ url: `${SITE.url}${path}` }));
}
