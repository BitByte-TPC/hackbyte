import type { Metadata } from "next";
import { StartMark } from "@/components/StartMark";
import { SPONSORS } from "@/content/sponsors";
import { describeSponsor } from "../../metadata";

interface SponsorRoute {
  params: Promise<{ slug: string }>;
}

/** Any other name is a 404. */
export const dynamicParams = false;

export const generateStaticParams = () => SPONSORS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: SponsorRoute): Promise<Metadata> {
  const { slug } = await params;
  return describeSponsor(SPONSORS.find((sponsor) => sponsor.slug === slug)!);
}

/** The layout holds the text and the 3D scene of this page. */
export default async function SponsorRoutePage({ params }: SponsorRoute) {
  const { slug } = await params;
  return (
    <>
      <StartMark page="sponsor" />
      {/* On screen before the 3D has started. */}
      <style>{`body:not(.ready) [data-sponsor="${slug}"] { display: block; }`}</style>
    </>
  );
}
