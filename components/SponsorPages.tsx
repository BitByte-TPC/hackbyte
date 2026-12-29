/** One page per sponsor. Their name is on the sticker, so on screen the text leaves it out. */
import Image from "next/image";
import { PRIZES, ROUTES } from "@/content/site";
import { SPONSORS, type Sponsor } from "@/content/sponsors";
import { BackKey } from "./BackKey";
import { Key } from "./Key";
import { RupeeSign } from "./RupeeSign";

function Prize({ sponsor }: { sponsor: Sponsor }) {
  const prize = PRIZES.find((candidate) => candidate.sponsor === sponsor.name);
  if (!prize) {
    return null;
  }
  return (
    <>
      <h2>
        {prize.win.startsWith("₹") && <RupeeSign />}
        {prize.win.replace("₹", "")}
      </h2>
      <p>{prize.task}</p>
    </>
  );
}

function SponsorPage({ sponsor }: { sponsor: Sponsor }) {
  const { name, slug, tone, about, site, steps, guide, photos } = sponsor;
  return (
    <article className="sponsor-page" data-sponsor={slug}>
      <BackKey href={ROUTES.sponsors} data-sponsor-back />
      <h1 className="visually-hidden">{name}</h1>
      <p className="sponsor-about">{about}</p>
      <Prize sponsor={sponsor} />
      {steps && (
        <>
          <h3>How to win</h3>
          <ul className="sponsor-steps">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </>
      )}
      {photos && (
        <div className="sponsor-photos">
          {photos.map((file) => (
            <div key={file}>
              <Image src={`/sponsor-photos/${slug}/${file}`} alt="" fill unoptimized />
            </div>
          ))}
        </div>
      )}
      <div className="key-row">
        {site && (
          <Key href={site} target="_blank" rel="noopener" tone={tone === "ink" ? "white" : "ink"}>
            Visit site
          </Key>
        )}
        {guide && (
          <Key href={guide} target="_blank" rel="noopener" tone="white">
            Read the guide
          </Key>
        )}
      </div>
    </article>
  );
}

export function SponsorPages() {
  return SPONSORS.map((sponsor) => <SponsorPage key={sponsor.slug} sponsor={sponsor} />);
}
