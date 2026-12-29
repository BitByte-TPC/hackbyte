/** All sponsors by tier. The cartridges are in 3D: these links hold their place and say who it is. */
import { LINKS, ROUTES } from "@/content/site";
import { SPONSORS, TIERS, getSponsorPath, type Tier } from "@/content/sponsors";
import { BackKey } from "./BackKey";
import { Key } from "./Key";

function Shelf({ tier: { id, name, line } }: { tier: Tier }) {
  const isFirst = id === TIERS[0].id;
  const isLast = id === TIERS[TIERS.length - 1].id;
  return (
    <section className="tier" data-tier={id}>
      <div className="tier-text">
        {isFirst && <BackKey href={ROUTES.sponsors} />}
        <h2>{name}</h2>
        <p>{line}</p>
        {isLast && (
          <Key href={LINKS.sponsor} tone="white">
            Sponsor us
          </Key>
        )}
      </div>
      <ul>
        {SPONSORS.map((sponsor, i) =>
          sponsor.tier === id ? (
            <li key={sponsor.slug}>
              <a className="cartridge" href={getSponsorPath(sponsor)} data-cartridge={i}>
                <span>{sponsor.name}</span>
              </a>
            </li>
          ) : null,
        )}
        {isLast && (
          <li>
            <a className="cartridge" href={LINKS.sponsor} data-cartridge={SPONSORS.length}>
              <span>Your name here</span>
            </a>
          </li>
        )}
      </ul>
    </section>
  );
}

export function SponsorShelf() {
  return (
    <article className="shelf-page">
      <h1 className="visually-hidden">Our sponsors</h1>
      {TIERS.map((tier) => (
        <Shelf key={tier.id} tier={tier} />
      ))}
    </article>
  );
}
