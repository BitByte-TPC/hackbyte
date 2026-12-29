import type { PinName } from "@/experience/kit/badges";

export const SITE = {
  name: "HackByte 5.0",
  title: "HackByte 5.0 | IIITDMJ Hackathon",
  description:
    "36 hours of hacking at IIITDM Jabalpur, 2 to 4 April 2027. Free to enter. There is a ghost in the monitor.",
  /** The official address. The bare domain redirects here. */
  url: "https://www.hackbyte.in",
  startDate: "2027-04-02",
  endDate: "2027-04-04",
} as const;

/** The pages next to the home page. The server and the 3D engine both use these titles. */
export const PAGE_TITLES = {
  schedule: "All times",
  crew: "The team",
  photos: "Photos",
} as const;

/** Places inside the site. Links to them never load a new page, see experience/navigation.ts. */
export const ROUTES = {
  home: "/",
  ask: "/#ask",
  schedule: "/schedule",
} as const;

export const LINKS = {
  register:
    "https://docs.google.com/forms/d/e/1FAIpQLSeEv_zcGKLHWnEI-7nDFyXwx6MKBInPido--srtDmbfnnSA8A/viewform",
  email: "mailto:hackbyte@iiitdmj.ac.in",
  sponsor: "mailto:hackbyte@iiitdmj.ac.in?subject=Sponsoring%20HackByte%205.0",
  instagram: "https://www.instagram.com/hackbyte.tpc",
  discord: "https://discord.com/invite/NTueHjdPn8",
  x: "https://x.com/HackbyteTPC",
  linkedin: "https://www.linkedin.com/company/bitbyte-tpc",
  rules: "https://github.com/MLH/mlh-policies/blob/main/code-of-conduct.md",
  musicCredit: "/credits.txt",
} as const;

export interface Stat {
  value: string;
  label: string;
}

/** Last year in three numbers. The 3D scene spells the values out in keycaps. */
export const STATS: Stat[] = [
  { value: "6,329", label: "people signed up" },
  { value: "450", label: "got in" },
  { value: "90", label: "things got built" },
];

export interface Stop {
  time: string;
  /** What is printed on the keycap. */
  key: string;
  title: string;
  place: string;
  hoursLeft: number;
  hue: string;
  /** Brightness of the LED wall, for hues that need more or less than the usual 0.45. */
  wallLevel?: number;
  isDeadline?: boolean;
}

/** The five moments worth stopping for. Everything else is on the schedule page. */
export const STOPS: Stop[] = [
  {
    time: "Fri 7:00 pm",
    key: "GO",
    title: "Start building",
    place: "L104, L105",
    hoursLeft: 36,
    hue: "#5eea85",
  },
  {
    time: "Sat 2:45 am",
    key: "2:45",
    title: "Snacks",
    place: "Lecture hall",
    hoursLeft: 28,
    hue: "#ffc414",
    wallLevel: 0.72,
  },
  {
    time: "Sat 2:00 pm",
    key: "2PM",
    title: "First judging",
    place: "L104, L105",
    hoursLeft: 17,
    hue: "#3d9dff",
  },
  {
    time: "Sun 1:45 am",
    key: "1:45",
    title: "Play games",
    place: "L104, L105",
    hoursLeft: 5,
    hue: "#b06bff",
  },
  {
    time: "Sun 7:00 am",
    key: "ESC",
    title: "Stop",
    place: "Hands off the keys",
    hoursLeft: 0,
    hue: "#ff4a1c",
    wallLevel: 0.6,
    isDeadline: true,
  },
];

interface ScheduleEvent {
  time: string;
  title: string;
  place: string;
  highlight?: "start" | "deadline";
}

export interface ScheduleDay {
  /** Spelled out on the LED wall. */
  id: "FRI" | "SAT" | "SUN";
  weekday: string;
  date: string;
  events: ScheduleEvent[];
}

export const SCHEDULE: ScheduleDay[] = [
  {
    id: "FRI",
    weekday: "Friday",
    date: "2 April",
    events: [
      { time: "2:30 pm", title: "Doors open", place: "Main gate" },
      { time: "2:30 pm", title: "Sign in", place: "Lecture hall" },
      { time: "5:00 pm", title: "Opening", place: "Auditorium" },
      { time: "6:45 pm", title: "Find your seat", place: "L104, L105" },
      { time: "7:00 pm", title: "Start building", place: "L104, L105", highlight: "start" },
      { time: "9:00 pm", title: "Dinner", place: "Mess hall" },
    ],
  },
  {
    id: "SAT",
    weekday: "Saturday",
    date: "3 April",
    events: [
      { time: "12:00 am", title: "Get help", place: "L104, L105" },
      { time: "1:45 am", title: "Play games", place: "L104, L105" },
      { time: "2:45 am", title: "Snacks", place: "Lecture hall" },
      { time: "4:30 am", title: "First check", place: "L104, L105" },
      { time: "7:30 am", title: "Breakfast", place: "Mess hall" },
      { time: "10:30 am", title: "A good talk", place: "L104, L105" },
      { time: "12:00 pm", title: "Lunch", place: "Mess hall" },
      { time: "2:00 pm", title: "First judging", place: "L104, L105" },
      { time: "4:45 pm", title: "Snacks", place: "L104, L105" },
      { time: "6:00 pm", title: "GitHub and MLH workshop", place: "L104, L105" },
      { time: "9:00 pm", title: "Dinner", place: "Mess hall" },
    ],
  },
  {
    id: "SUN",
    weekday: "Sunday",
    date: "4 April",
    events: [
      { time: "12:00 am", title: "Get help", place: "L104, L105" },
      { time: "1:45 am", title: "Play games", place: "L104, L105" },
      { time: "2:45 am", title: "Snacks", place: "L104, L105" },
      { time: "4:00 am", title: "Last check", place: "L104, L105" },
      { time: "6:00 am", title: "Try to be done", place: "Online" },
      { time: "7:00 am", title: "Stop", place: "Online", highlight: "deadline" },
      { time: "7:30 am", title: "Breakfast", place: "Mess hall" },
      { time: "9:30 am", title: "Final judging", place: "L104, L105" },
      { time: "12:00 pm", title: "Lunch", place: "Mess hall" },
      { time: "2:30 pm", title: "Prizes", place: "Auditorium", highlight: "start" },
    ],
  },
];

export interface Prize {
  pin: PinName;
  win: string;
  sponsor: string;
  task: string;
}

export const PRIZES: Prize[] = [
  {
    pin: "fintech-rupee-coin",
    win: "₹25,000",
    sponsor: "Rovo",
    task: "Get the most likes on your post.",
  },
  {
    pin: "gaming-controller",
    win: "$150",
    sponsor: "SpacetimeDB",
    task: "Make the best live app or game.",
  },
  {
    pin: "terminal-ghost",
    win: "$150",
    sponsor: "Superplane",
    task: "Make the best tool for developers.",
  },
  { pin: "cybersecurity-padlock", win: "$109", sponsor: "ArmorIQ", task: "Make the safest AI." },
  {
    pin: "web3-chain-coin",
    win: "Ledger Nano S Plus",
    sponsor: "Solana",
    task: "Make the best thing with Solana.",
  },
  {
    pin: "open-innovation-bulb",
    win: "Portable projectors",
    sponsor: "Vultr",
    task: "Make the best thing with Vultr.",
  },
  {
    pin: "healthtech-heart",
    win: "Beats earbuds",
    sponsor: "ElevenLabs",
    task: "Make the best thing with ElevenLabs.",
  },
  {
    pin: "hardware-chip",
    win: "IoT starter kit",
    sponsor: "MongoDB",
    task: "Make the best thing with MongoDB Atlas.",
  },
  {
    pin: "coin",
    win: "Google swag kits",
    sponsor: "Gemini",
    task: "Make the best thing with the Gemini API.",
  },
  {
    pin: "ai-pilot",
    win: "GitHub shirts",
    sponsor: "GitHub",
    task: "Make the best thing with GitHub.",
  },
];

export type StickerTone = "mint" | "ink" | "white" | "red" | "blue" | "violet" | "acid" | "peach";
export type StickerShape = "burst" | "notch" | "pill" | "round";

export interface Sponsor {
  name: string;
  /** Sticker size. Bigger sponsors get bigger stickers. */
  size: number;
  tone: StickerTone;
  shape: StickerShape;
  /** Where the sticker sits on the laptop, and how far it is turned. */
  at: [x: number, y: number, angle: number];
}

export const SPONSORS: Sponsor[] = [
  { name: "Webdock", size: 3, tone: "mint", shape: "burst", at: [-1.55, 1.45, 0.06] },
  { name: "GitHub", size: 2.3, tone: "ink", shape: "notch", at: [1.75, 1.75, -0.09] },
  { name: "Logitech", size: 2.3, tone: "white", shape: "pill", at: [-2.55, -0.1, -0.12] },
  { name: "ArmorIQ", size: 1.7, tone: "red", shape: "pill", at: [2.55, 0.72, 0.1] },
  { name: "SpacetimeDB", size: 1.7, tone: "ink", shape: "notch", at: [0.15, -1.98, 0.05] },
  { name: "Rovo", size: 1.6, tone: "blue", shape: "notch", at: [-3.05, 1.12, 0.16] },
  { name: "Insforge", size: 1.6, tone: "mint", shape: "pill", at: [3.05, -0.25, -0.13] },
  { name: "Superplane", size: 1.6, tone: "violet", shape: "notch", at: [-2.3, -1.12, 0.08] },
  { name: "AI Square", size: 1.5, tone: "acid", shape: "notch", at: [2.5, -1.3, 0.07] },
  { name: "HackCulture", size: 1.4, tone: "white", shape: "pill", at: [-0.2, 2.35, -0.05] },
  {
    name: "The Biryani Alchemy",
    size: 1.5,
    tone: "peach",
    shape: "notch",
    at: [-2.75, -2.1, -0.07],
  },
  { name: "Onni Pizza", size: 1.3, tone: "red", shape: "round", at: [3, 2.38, 0.14] },
  { name: "Roll Ricks", size: 1.3, tone: "acid", shape: "pill", at: [2.75, -2.2, -0.12] },
  { name: "Daluram", size: 1.2, tone: "white", shape: "notch", at: [-3.2, 2.3, -0.14] },
  { name: "Haji Basheer", size: 1.3, tone: "mint", shape: "pill", at: [0.35, 1.02, 0.04] },
];

export interface Question {
  question: string;
  /** Spelled out letter by letter. YES and NO have their own spot on the board. */
  answer: string;
  detail: string;
}

export const QUESTIONS: Question[] = [
  { question: "How much is it?", answer: "FREE", detail: "Food too." },
  { question: "Can I come alone?", answer: "YES", detail: "We find you a team." },
  { question: "Is it online?", answer: "NO", detail: "You have to come here." },
  { question: "Am I too new?", answer: "NO", detail: "Beginners are welcome." },
  { question: "Can I use old work?", answer: "NO", detail: "Start fresh on Friday." },
  { question: "Is there a theme?", answer: "NO", detail: "Build anything." },
  { question: "Where do I sleep?", answer: "FLOOR", detail: "You get a mattress." },
  { question: "Can friends join later?", answer: "YES", detail: "They sign up too." },
];

export const CREW_GROUPS = ["Organisers", "Speakers", "Mentors", "Family"] as const;
export type CrewGroup = (typeof CREW_GROUPS)[number];

export const CREW: Record<CrewGroup, string[]> = {
  Organisers: [
    "Om Thorat",
    "Ayush Saksena",
    "Hemang Mishra",
    "Abhijeet W",
    "Tanmay Deobhankar",
    "Sarthak Yeole",
    "Sujal Agrawal",
    "Vaibhav Sahu",
    "Harshil",
    "Prince Deepak Siddharth",
    "Kshitij Patel",
    "Ashika Jain",
    "Vishal Painjane",
    "Tanishka Nibariya",
    "Safal Tripathi",
    "Mariam Eqbal",
    "Divyanshu Singh",
    "Shounak Patil",
    "Kumar S Shalabh",
    "Ayush Narsian",
    "Tanmay Wani",
  ],
  Speakers: ["Urvi Bhanushali", "Ayo Oni", "Sunil Khemka"],
  Mentors: [
    "Sanidhya",
    "Anjana Sankar",
    "Vedant Jain",
    "Jay Gala",
    "Siddhant Khare",
    "Ajwad Shaikh",
    "Avinal Kumar",
    "Harshit Singh",
    "Mitesh Kumar",
    "Mohd Toukir Khan",
    "Naman Bansal",
    "Neelu Gupta",
    "Nikhil Mankani",
    "Aishwarya Nathani",
  ],
  Family: [
    "Eshaan Modi",
    "Aditya Kumar Gupta",
    "Rishi Godre",
    "Pratik Solanki",
    "Joyee Biswas",
    "Akshay Behl",
    "Samriddhi Sharma",
    "Divyansh Bisht",
    "Uttara Kamat",
    "Akash Paloju",
    "Revathy Raj",
    "Samaksh Agarwal",
    "Rahul R Nadkarni",
    "Agrim Gupta",
    "Shreyans Katariya",
    "Rishikesh Kuppala",
    "Aarav Jain",
    "Kushagra Gupta",
    "Dhruv Parmar",
    "Abhijay Rawat",
  ],
};

export const PHOTO_COUNT = 19;

export interface Channel {
  name: string;
  /** What the monitor in the menu shows, one entry per line. */
  screen: string[];
  tone: "ink" | "mint" | "red" | "white";
  href: string;
}

/** The menu. Every entry is a monitor on the wall, in this order. */
export const CHANNELS: Channel[] = [
  { name: "Start", screen: ["START"], tone: "ink", href: "/#hero" },
  { name: "Last year", screen: ["LAST", "YEAR"], tone: "mint", href: "/#last-year" },
  { name: "36 hours", screen: ["36", "HOURS"], tone: "ink", href: "/#hours" },
  { name: "Prizes", screen: ["PRIZES"], tone: "red", href: "/#prizes" },
  { name: "Sponsors", screen: ["SPONSORS"], tone: "white", href: "/#sponsors" },
  { name: "Ask the ghost", screen: ["ASK"], tone: "ink", href: "/#ask" },
  { name: "All times", screen: ["TIMES"], tone: "white", href: "/schedule" },
  { name: "The team", screen: ["TEAM"], tone: "mint", href: "/crew" },
  { name: "Photos", screen: ["PHOTOS"], tone: "ink", href: "/photos" },
  { name: "Sign up", screen: ["SIGN", "UP"], tone: "red", href: "/#register" },
];
