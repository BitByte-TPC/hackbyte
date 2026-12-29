import type { MetadataRoute } from "next";
import { PAGE_TITLES, SITE } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", ...Object.keys(PAGE_TITLES)].map((path) => ({ url: `${SITE.url}/${path}` }));
}
