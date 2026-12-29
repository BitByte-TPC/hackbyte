/** The text of the menu, and of the three pages next to the home page. */
import { CHANNELS, CREW, CREW_GROUPS, SCHEDULE } from "@/content/site";
import { Panel } from "./Panel";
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

const CREW_TABS = [
  { label: "Everyone", group: "", index: -1 },
  ...CREW_GROUPS.map((group, index) => ({ label: group, group, index })),
];

export function Crew() {
  return (
    <Panel section="crew" tone="mint">
      <h1>The team</h1>
      <div className="crew-tabs" role="group" aria-label="Show">
        {CREW_TABS.map(({ label, group, index }) => (
          <button
            key={label}
            type="button"
            data-action="crew-group"
            data-crew-group={group}
            data-value={index}
            aria-pressed={group === ""}
          >
            {label}
          </button>
        ))}
      </div>
      {/* On screen each name belongs to a ghost, so this list is for screen readers. */}
      <div className="visually-hidden">
        {CREW_GROUPS.map((group) => (
          <section key={group}>
            <h2>{group}</h2>
            <ul>
              {CREW[group].map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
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
    </Panel>
  );
}
