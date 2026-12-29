/** What search engines and link previews read about each page. */
import type { Metadata } from "next";
import { PAGE_TITLES, SITE, getPagePath } from "@/content/site";
import { getSponsorPath, type Sponsor } from "@/content/sponsors";
import shareImage from "./share-image.jpg";

/**
 * Where this copy of the site is hosted. Link previews load their image from here, so they also
 * work on a copy that is not on the official domain. Vercel sets the variable by itself.
 */
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const ORIGIN = host ? `https://${host}` : SITE.url;

const SHARE_IMAGE = {
  url: shareImage.src,
  width: shareImage.width,
  height: shareImage.height,
  alt: "A white vinyl ghost waving in front of the word HACKBYTE on a green LED wall",
};

function describe(path: string, title: string, description: string): Metadata {
  return {
    description,
    // Search engines should only list the official site, never a copy of it.
    alternates: { canonical: `${SITE.url}${path}` },
    openGraph: {
      title,
      description,
      url: path,
      siteName: "HackByte",
      locale: "en_IN",
      type: "website",
      images: [SHARE_IMAGE],
    },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
  };
}

export const homeMetadata: Metadata = {
  ...describe("/", SITE.title, SITE.description),
  title: { absolute: SITE.title },
};

export const describePage = (page: keyof typeof PAGE_TITLES, description: string): Metadata => ({
  ...describe(getPagePath(page), `${PAGE_TITLES[page]} | ${SITE.name}`, description),
  title: PAGE_TITLES[page],
});

export const describeSponsor = (sponsor: Sponsor): Metadata => ({
  ...describe(
    getSponsorPath(sponsor),
    `${sponsor.name} | ${SITE.name}`,
    `${sponsor.name} sponsors ${SITE.name}, the hackathon of IIITDM Jabalpur.`,
  ),
  title: sponsor.name,
});

/** Lets Google show the date and place of the event in its results. */
export const EVENT_DATA = {
  "@context": "https://schema.org",
  "@type": "Event",
  name: SITE.name,
  description: SITE.description,
  url: SITE.url,
  image: `${ORIGIN}${shareImage.src}`,
  startDate: SITE.startDate,
  endDate: SITE.endDate,
  eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
  eventStatus: "https://schema.org/EventScheduled",
  isAccessibleForFree: true,
  location: {
    "@type": "Place",
    name: "IIITDM Jabalpur",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Dumna Airport Road",
      addressLocality: "Jabalpur",
      addressRegion: "Madhya Pradesh",
      postalCode: "482005",
      addressCountry: "IN",
    },
  },
  organizer: { "@type": "Organization", name: "HackByte", url: SITE.url },
};
