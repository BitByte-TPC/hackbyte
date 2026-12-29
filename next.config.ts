import type { NextConfig } from "next";

/** Pages of the previous site, and where their content lives now. */
const MOVED_PAGES = {
  "/faq": "/#ask",
  "/gallery": "/photos",
  "/humans": "/crew",
  "/prizes": "/#prizes",
  "/sponsors": "/#sponsors",
  "/timeline": "/schedule",
  "/live": "/schedule",
  "/contact": "/#register",
};

/** Files in public/ keep their name when they change, so they are cached for a day, not forever. */
const CACHED_FOLDERS = ["models", "sfx", "music", "photos", "pins", "brand"];

const nextConfig: NextConfig = {
  // One file less that can get lost on the way. Without its styles the page would stay blank.
  experimental: { inlineCss: true },
  async headers() {
    return CACHED_FOLDERS.map((folder) => ({
      source: `/${folder}/:file*`,
      headers: [
        { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
      ],
    }));
  },
  async redirects() {
    return [
      ...Object.entries(MOVED_PAGES).map(([source, destination]) => ({
        source,
        destination,
        permanent: false,
      })),
      {
        source: "/aftermovie",
        destination: "https://www.youtube.com/watch?v=xKLlWAJvdDQ",
        permanent: false,
      },
      {
        source: "/prospectus",
        destination: "https://drive.google.com/file/d/1blHGsJxi7QvnNPAwxOuVTuetMbt_KccR/view",
        permanent: false,
      },
      {
        source: "/chat",
        destination: "https://discord.com/invite/NTueHjdPn8",
        permanent: false,
      },
      {
        source: "/armoriq",
        destination:
          "https://docs.google.com/document/d/1p8C4bNk7fKwBeMYhsrxQrYMvXzI3G7SjABFLX4c0ahg/edit?usp=sharing",
        permanent: false,
      },
      {
        source: "/stdb",
        destination:
          "https://docs.google.com/document/d/19Vb6-k2Ue5xG6nN9nktWUaN5xXkLZRIp-hjFoAyuH8w/edit?usp=sharing",
        permanent: false,
      },
      {
        source: "/rovo",
        destination:
          "https://docs.google.com/document/d/15sBmYcxLwRdxDpXuqXzJyrfD1fCdKl1EUoIBUoPow-I/edit?usp=sharing",
        permanent: false,
      },
      {
        source: "/superplane",
        destination:
          "https://docs.google.com/document/d/141s4utWJOrSl40FPtqbYwcF3VbmuQ4ccCI9djJLHt7A/edit?usp=sharing",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
