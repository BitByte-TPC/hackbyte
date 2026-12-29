/** The text of the home page, one panel per chapter in experience/story.ts. */
import { LINKS, PRIZES, QUESTIONS, ROUTES, STATS, STOPS } from "@/content/site";
import { SPONSORS, getSponsorPath } from "@/content/sponsors";
import { Key } from "./Key";
import { Panel } from "./Panel";
import { BadgeButtons } from "./Person";
import { RupeeSign } from "./RupeeSign";
import { SignUpKey } from "./SignUpKey";

function Hero() {
  return (
    <Panel section="hero" id="hero">
      <h1 className="visually-hidden">HackByte 5.0</h1>
      <p>
        Build anything in 36 hours.
        <br />2 to 4 April. IIITDM Jabalpur.
      </p>
      <div className="key-row">
        <Key tone="white" data-action="autoplay" data-play>
          Play
        </Key>
        <SignUpKey />
      </div>
    </Panel>
  );
}

function LastYear() {
  return (
    <Panel section="swarm" id="last-year" tone="mint">
      <h2 className="visually-hidden">Last year</h2>
      {STATS.map(({ value, label }) => (
        <p key={label} data-stat>
          <span className="visually-hidden">{value} </span>
          {label}
        </p>
      ))}
    </Panel>
  );
}

function Hours() {
  const [first] = STOPS;
  return (
    <Panel section="hours" id="hours">
      <h2 className="visually-hidden">36 hours</h2>
      <div className="stop" aria-live="polite">
        <time id="stop-time">{first.time}</time>
        <h3 id="stop-title">{first.title}</h3>
        <p id="stop-place">{first.place}</p>
      </div>
      <Key href={ROUTES.schedule} size="small" tone="white">
        All times
      </Key>
    </Panel>
  );
}

function Prizes() {
  return (
    <Panel section="prizes" id="prizes">
      <div className="prize-intro">
        <h2>
          <RupeeSign />5 lakh prize pool
        </h2>
        <p>
          Win cash, gadgets and swag.
          <br />
          Move the claw and press Drop.
        </p>
        <Key tone="white" data-action="drop">
          Drop
        </Key>
        <details>
          <summary>See all prizes</summary>
          <ul>
            {PRIZES.map(({ pin, win }, i) => (
              <li key={pin}>
                <button type="button" data-action="prize" data-value={i}>
                  {win}
                </button>
              </li>
            ))}
          </ul>
        </details>
      </div>
      <div id="won" className="won" hidden>
        <h3>
          <RupeeSign id="won-rupee" />
          <span id="won-title" />
        </h3>
        <p>
          <span id="won-task" />
          <br />
          Prize by <b id="won-sponsor" />.
        </p>
        <Key tone="white" data-action="drop-again">
          Again
        </Key>
      </div>
    </Panel>
  );
}

function Sponsors() {
  return (
    <Panel section="sponsors" id="sponsors" tone="light">
      <h2>Our sponsors</h2>
      <p>They pay. You eat. Peel one off.</p>
      <div className="key-row">
        <Key href={ROUTES.shelf} tone="ink">
          See them all
        </Key>
        <Key href={LINKS.sponsor} tone="white">
          Sponsor us
        </Key>
      </div>
      {/* The stickers are in 3D. These links are their keyboard and reader version. */}
      <ul className="hidden-links">
        {SPONSORS.map((sponsor, i) => (
          <li key={sponsor.slug}>
            <a className="visually-hidden" href={getSponsorPath(sponsor)} data-sticker={i}>
              {sponsor.name}
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Mentors() {
  return (
    <Panel section="mentors" id="mentors">
      <h2>Mentors</h2>
      <p>Stuck at 3 am? Ask one of them.</p>
      <Key href={ROUTES.crew} tone="white">
        Meet the team
      </Key>
      <BadgeButtons group="Mentors" />
    </Panel>
  );
}

function Ask() {
  return (
    <Panel section="ask" id="ask">
      <h2>Ask the ghost</h2>
      <ul className="questions">
        {QUESTIONS.map(({ question }, i) => (
          <li key={question}>
            <button
              type="button"
              data-action="question"
              data-question
              data-value={i}
              aria-pressed="false"
            >
              {question}
            </button>
          </li>
        ))}
      </ul>
      <div className="answer" aria-live="polite">
        <b id="answer" />
        <p id="answer-detail" />
      </div>
    </Panel>
  );
}

const FOOTER_LINKS = [
  { label: "Contact us", href: ROUTES.contact },
  { label: "Email", href: LINKS.email },
  { label: "Instagram", href: LINKS.instagram },
  { label: "Discord", href: LINKS.discord },
  { label: "X", href: LINKS.x },
  { label: "LinkedIn", href: LINKS.linkedin },
  { label: "Rules", href: LINKS.rules },
  // The licence of the track asks for a visible credit.
  { label: "Music by Kevin MacLeod", href: LINKS.musicCredit },
];

function Finale() {
  return (
    <Panel section="out" id="register">
      <button className="visually-hidden" type="button" data-action="hit">
        Hit enter to break the glass
      </button>
      <div className="free">
        <h2>
          <span>He&rsquo;s</span> <span>out</span>
        </h2>
        <p>Now you get in.</p>
        <SignUpKey size="large" />
      </div>
      <footer>
        <address>IIITDM Jabalpur, Dumna Airport Road, 482005</address>
        <nav aria-label="Elsewhere">
          {FOOTER_LINKS.map(({ label, href }) => (
            <a key={label} href={href}>
              {label}
            </a>
          ))}
        </nav>
      </footer>
    </Panel>
  );
}

export function Chapters() {
  return (
    <>
      <Hero />
      <LastYear />
      <Hours />
      <Prizes />
      <Sponsors />
      <Mentors />
      <Ask />
      <Finale />
    </>
  );
}
