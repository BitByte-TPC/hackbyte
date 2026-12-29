/** The words that go with the name badges in experience/scenes/lanyards.ts. */
import { PEOPLE } from "@/content/people";
import type { CrewGroup } from "@/content/site";
import { BackKey } from "./BackKey";
import { Key } from "./Key";

/** The badges are in 3D. These buttons are their keyboard and reader version. */
export function BadgeButtons({ group }: { group: CrewGroup }) {
  return (
    <ul className="hidden-links">
      {PEOPLE.map((person, i) =>
        person.group === group ? (
          <li key={person.name}>
            <button
              className="visually-hidden"
              type="button"
              data-action="person"
              data-value={i}
              data-badge={i}
            >
              {person.name}
            </button>
          </li>
        ) : null,
      )}
    </ul>
  );
}

/** Stands next to the badge that was pulled closer. */
export function PersonCard() {
  return (
    <section id="person" className="person" data-tone="dark" aria-live="polite" hidden>
      <BackKey data-action="person-close" />
      <h2 id="person-name">Name</h2>
      <p id="person-title">Title</p>
      <div className="key-row">
        <Key
          id="person-linkedin"
          href="https://www.linkedin.com/"
          target="_blank"
          rel="noopener"
          tone="ink"
        >
          LinkedIn
        </Key>
        <Key
          id="person-x"
          href="https://x.com/"
          target="_blank"
          rel="noopener"
          tone="ink"
          aria-label="X"
        >
          X
        </Key>
      </div>
    </section>
  );
}
