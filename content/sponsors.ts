/** The sponsors: their sticker on the laptop, their cartridge on the shelf, and what their own page says. */

export type StickerTone = "mint" | "ink" | "white" | "red" | "blue" | "violet" | "acid" | "peach";
export type StickerShape = "burst" | "notch" | "pill" | "round";

export type TierId = "title" | "gold" | "silver" | "food" | "platform";

export interface Tier {
  id: TierId;
  name: string;
  line: string;
}

/** Every kind of sponsor, in the order of the shelves. */
export const TIERS: Tier[] = [
  { id: "title", name: "Title sponsor", line: "The biggest one of all." },
  { id: "gold", name: "Gold", line: "They gave a lot." },
  { id: "silver", name: "Silver", line: "They gave a lot too." },
  { id: "food", name: "Food", line: "They feed you. Be nice to them." },
  { id: "platform", name: "Platform", line: "They help us run it. You could be next." },
];

export interface Sponsor {
  name: string;
  tier: TierId;
  /** The last part of the address of their page. */
  slug: string;
  /** Sticker size. Bigger sponsors get bigger stickers. */
  size: number;
  tone: StickerTone;
  shape: StickerShape;
  /** Where the sticker sits on the laptop, and how far it is turned. */
  at: [x: number, y: number, angle: number];
  /** The background their logo is made for. White if left out. The file is in public/sponsor-logos/. */
  logoPaper?: string;
  /** What they do, in one line. */
  about: string;
  site?: string;
  /** How to win their prize. The prize itself is in PRIZES, in site.ts. */
  steps?: string[];
  /** Something to read before starting. */
  guide?: string;
  /** Files in public/sponsor-photos/<slug>/. */
  photos?: string[];
}

export const SPONSORS: Sponsor[] = [
  {
    name: "Webdock",
    tier: "title",
    slug: "webdock",
    size: 3,
    tone: "mint",
    shape: "burst",
    at: [-1.55, 1.45, 0.06],
    about: "Fast servers at a price you can predict.",
    site: "https://webdock.io/en",
  },
  {
    name: "GitHub",
    tier: "gold",
    slug: "github",
    size: 2.3,
    tone: "ink",
    shape: "notch",
    at: [1.75, 1.75, -0.09],
    about: "The place where code lives.",
    site: "https://github.com/",
    steps: ["Sign up for GitHub Global Campus.", "Keep your project's code on GitHub."],
  },
  {
    name: "Logitech",
    tier: "gold",
    slug: "logitech",
    size: 2.3,
    tone: "white",
    shape: "pill",
    at: [-2.55, -0.1, -0.12],
    about: "Mice, keyboards and webcams.",
    site: "https://www.logitech.com/",
  },
  {
    name: "ArmorIQ",
    tier: "silver",
    slug: "armoriq",
    size: 1.7,
    tone: "red",
    shape: "pill",
    at: [2.55, 0.72, 0.1],
    about: "Stops AI agents from going rogue.",
    site: "https://armoriq.ai/",
    steps: [
      "Write down what your agent may do.",
      "Enforce it with ArmorClaw.",
      "Show one action that works, and one that gets blocked.",
      "Log the reason for both.",
    ],
  },
  {
    name: "SpacetimeDB",
    tier: "silver",
    slug: "spacetimedb",
    size: 1.7,
    tone: "ink",
    shape: "notch",
    at: [0.15, -1.98, 0.05],
    about: "A database that keeps everyone in sync, live.",
    site: "https://spacetimedb.com/",
    steps: [
      "Use SpacetimeDB as your main backend.",
      "Make something live, like a chat, a game or a shared tool.",
      "It does not have to be a game.",
    ],
  },
  {
    name: "Rovo",
    tier: "silver",
    slug: "rovo",
    size: 1.6,
    tone: "blue",
    shape: "notch",
    at: [-3.05, 1.12, 0.16],
    about: "A social app for people who build things.",
    site: "https://rovo-app.com/",
    steps: [
      "Post your project. One post per team.",
      "Add your teammates and what each one does.",
      "Post updates while you build.",
    ],
  },
  {
    name: "Insforge",
    tier: "silver",
    slug: "insforge",
    size: 1.6,
    tone: "mint",
    shape: "pill",
    at: [3.05, -0.25, -0.13],
    about: "Cloud tools made for AI coding agents.",
    site: "https://insforge.dev/",
  },
  {
    name: "Superplane",
    tier: "silver",
    slug: "superplane",
    size: 1.6,
    tone: "violet",
    shape: "notch",
    at: [-2.3, -1.12, 0.08],
    about: "Open source automation for people who ship software.",
    site: "https://superplane.com/",
    steps: [
      "Build a Canvas that fixes a real problem.",
      "Or add something new to Superplane.",
      "Or do both. Good ideas beat polish.",
    ],
    guide: "https://docs.superplane.com/",
  },
  {
    name: "AI Square",
    tier: "silver",
    slug: "ai-square",
    size: 1.5,
    tone: "acid",
    shape: "notch",
    at: [2.5, -1.3, 0.07],
    about: "Helps teams prove their AI agents can be trusted.",
    site: "https://aisquare.studio/",
  },
  {
    name: "HackCulture",
    tier: "platform",
    slug: "hackculture",
    size: 1.4,
    tone: "white",
    shape: "pill",
    at: [-0.2, 2.35, -0.05],
    about: "A platform for running hackathons.",
    site: "https://hackculture.io/",
  },
  {
    name: "The Biryani Alchemy",
    tier: "food",
    slug: "the-biryani-alchemy",
    size: 1.5,
    tone: "peach",
    shape: "notch",
    at: [-2.75, -2.1, -0.07],
    about: "Biryani.",
  },
  {
    name: "Onni Pizza",
    tier: "food",
    slug: "onni-pizza",
    size: 1.3,
    tone: "red",
    shape: "round",
    at: [3, 2.38, 0.14],
    logoPaper: "#181818",
    about: "Pizza.",
  },
  {
    name: "Roll Ricks",
    tier: "food",
    slug: "roll-ricks",
    size: 1.3,
    tone: "acid",
    shape: "pill",
    at: [2.75, -2.2, -0.12],
    about: "Rolls.",
  },
  {
    name: "Daluram",
    tier: "food",
    slug: "daluram",
    size: 1.2,
    tone: "white",
    shape: "notch",
    at: [-3.2, 2.3, -0.14],
    logoPaper: "#000000",
    about: "A friend of HackByte.",
    site: "https://daluram.com/",
  },
  {
    name: "Haji Basheer",
    tier: "food",
    slug: "haji-basheer",
    size: 1.3,
    tone: "mint",
    shape: "pill",
    at: [0.35, 1.02, 0.04],
    logoPaper: "#000000",
    about: "A friend of HackByte.",
    site: "https://hajibasheer.com/",
  },
];

export const getSponsorPath = ({ slug }: Sponsor) => `/sponsors/${slug}`;
