/** The text of the menu, and of the pages next to the home page. */
import { CHANNELS, CONTACT_KEYS, CREW_GROUPS, LINKS, SCHEDULE } from "@/content/site";
import { Key } from "./Key";
import { Panel } from "./Panel";
import { BadgeButtons } from "./Person";
import { SignUpKey } from "./SignUpKey";

export function Schedule() {
  return (
    <article className="schedule-page">
      {SCHEDULE.map(({ id, weekday, date, events }) => (
        <section key={id} className="day" data-day={id}>
          <h2>
            {/* The LED wall next to the list shows the weekday. */}
            <span className="visually-hidden">{weekday} </span>
            {date}
          </h2>
          <ul>
            {events.map(({ time, title, place, highlight }) => (
              <li key={time + title} data-highlight={highlight}>
                <time>{time}</time>
                <b>{title}</b>
                <span>{place}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}

export function Crew() {
  return (
    <Panel section="crew" id="crew">
      <h1>The team</h1>
      <div className="crew-tabs" role="group" aria-label="Show">
        {CREW_GROUPS.map((group, i) => (
          <button
            key={group}
            type="button"
            data-action="crew-group"
            data-crew-group={group}
            data-value={i}
            aria-pressed={i === 0}
          >
            {group}
          </button>
        ))}
      </div>
      {CREW_GROUPS.map((group) => (
        <section key={group}>
          <h2 className="visually-hidden">{group}</h2>
          <BadgeButtons group={group} />
        </section>
      ))}
    </Panel>
  );
}

export function Photos() {
  return (
    <Panel section="photos" id="photos">
      <h1>Last year</h1>
      <SignUpKey>Come this year</SignUpKey>
    </Panel>
  );
}

export function Contact() {
  return (
    <Panel section="contact" tone="light">
      <h1>Contact us</h1>
      <p>
        <a href={LINKS.email}>hackbyte@iiitdmj.ac.in</a>
      </p>
      <address>
        IIITDM Jabalpur, Dumna Airport Road,
        <br />
        Jabalpur 482005
      </address>
      <Key href={LINKS.sponsor} tone="ink">
        Sponsor us
      </Key>
      {/* The keys of the phone are in 3D. These links are their keyboard and reader version. */}
      <ul className="hidden-links">
        {CONTACT_KEYS.map(({ name, href }, i) => (
          <li key={name}>
            <a className="visually-hidden" href={href} data-contact={i}>
              {name}
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** The menu itself is a wall of monitors in 3D. These links are its keyboard and reader version. */
export function Menu() {
  return (
    <Panel section="menu">
      <nav aria-label="Main">
        <ul>
          {CHANNELS.map(({ name, href }, i) => (
            <li key={name}>
              <a className="visually-hidden" href={href} data-channel={i}>
                {name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <button
        id="motion-button"
        className="motion-button"
        type="button"
        data-action="motion"
        aria-pressed="false"
      >
        Less motion
      </button>
    </Panel>
  );
}
