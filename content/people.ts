/** The people with a photo, and where to find them. Their names are in CREW, in site.ts. */
import { CREW, type CrewGroup } from "./site";

export type BadgeGroup = Exclude<CrewGroup, "Family">;

/**
 * One picture per group, with a square of 288 px for every person in the order of CREW. To change
 * one: `npm run set-photo -- mentors 3 photo.jpg`.
 */
export const PHOTO_SHEETS: Record<BadgeGroup, { file: string; columns: number; rows: number }> = {
  Organisers: { file: "organisers", columns: 7, rows: 3 },
  Speakers: { file: "speakers", columns: 3, rows: 1 },
  Mentors: { file: "mentors", columns: 7, rows: 2 },
};

export interface Person {
  name: string;
  group: BadgeGroup;
  /** Which square of the picture is theirs. */
  cell: number;
}

const BADGE_GROUPS: BadgeGroup[] = ["Organisers", "Speakers", "Mentors"];

export const hasBadges = (group: CrewGroup): group is BadgeGroup => group in PHOTO_SHEETS;

export const PEOPLE: Person[] = BADGE_GROUPS.flatMap((group) =>
  CREW[group].map((name, cell) => ({ name, group, cell })),
);

/** Names on LinkedIn and X. */
export interface Profile {
  linkedin: string;
  x?: string;
}

export const PROFILES: Partial<Record<string, Profile>> = {
  "Om Thorat": { linkedin: "om-thorat", x: "ProbablyOm" },
  "Ayush Saksena": { linkedin: "ayush-saksena", x: "_ayushsaksena" },
  "Hemang Mishra": { linkedin: "hemangmishra", x: "HemangMishra10" },
  "Abhijeet W": { linkedin: "abhijeetw", x: "abhijeetw035" },
  "Tanmay Deobhankar": { linkedin: "tanmay-deobhankar", x: "tanmay9982" },
  "Sarthak Yeole": { linkedin: "sarthak-yeole-399a93297", x: "Sarthak_256" },
  "Sujal Agrawal": { linkedin: "sujal-agrawal-823959296", x: "AgrawalSujal182" },
  "Vaibhav Sahu": { linkedin: "vaibhav-sahu-93664a28a", x: "Vaibhav02971972" },
  Harshil: { linkedin: "harshil13", x: "harshiill_13" },
  "Prince Deepak Siddharth": { linkedin: "prince-deepak-siddharth-1b1476288" },
  "Kshitij Patel": { linkedin: "kshitij-patel-a2665328b", x: "Kshitij_patel54" },
  "Ashika Jain": { linkedin: "ashika5", x: "AshikaJain6434" },
  "Vishal Painjane": { linkedin: "vishal-painjane", x: "vishal_painjane" },
  "Tanishka Nibariya": { linkedin: "tanishka-nibariya-4390a428b", x: "tanishkaa89" },
  "Safal Tripathi": { linkedin: "safal-tripathi-47311823a", x: "iamsafal10" },
  "Mariam Eqbal": { linkedin: "mariam-eqbal", x: "xmwriam" },
  "Divyanshu Singh": { linkedin: "divyanshu-singh-856696290", x: "Divi_Hectic4u" },
  "Shounak Patil": { linkedin: "shounak-patil", x: "PatilShounak" },
  "Kumar S Shalabh": { linkedin: "kumar-sshalabh-629341203" },
  "Ayush Narsian": { linkedin: "ayushnarsian", x: "NarsianAyush" },
  "Tanmay Wani": { linkedin: "tanmay-wani-5029062b0", x: "tanny1357" },
  "Urvi Bhanushali": { linkedin: "urvibh" },
  "Ayo Oni": { linkedin: "ayokunle-oni" },
  "Sunil Khemka": { linkedin: "sunilkhemka", x: "beyondearth" },
  Sanidhya: { linkedin: "sanidhyagoel18", x: "SanidhyaGoel18" },
  "Anjana Sankar": { linkedin: "anjana-sankar-1ba508243" },
  "Vedant Jain": { linkedin: "vedant-jain-781006145", x: "vedantj_03" },
  "Jay Gala": { linkedin: "jaykishorgala", x: "jaygala223" },
  "Siddhant Khare": { linkedin: "siddhantkhare24", x: "Siddhant_K_code" },
  "Ajwad Shaikh": { linkedin: "ajwad-shaikh", x: "AjwadShaikh3" },
  "Avinal Kumar": { linkedin: "avinal", x: "Avinal_" },
  "Harshit Singh": { linkedin: "helios1101", x: "helios1101" },
  "Mitesh Kumar": { linkedin: "mitesh-kumar-b0818b143", x: "itnmitesh" },
  "Mohd Toukir Khan": { linkedin: "toukirkhan", x: "toukirkhan_" },
  "Naman Bansal": { linkedin: "namanbansal013", x: "namanbansal0013" },
  "Neelu Gupta": { linkedin: "neelu-gupta", x: "gptneelu" },
  "Nikhil Mankani": { linkedin: "nikhilmankani", x: "niksm07" },
  "Aishwarya Nathani": { linkedin: "aishwarya-nathani" },
};

export const getLinkedIn = ({ linkedin }: Profile) => `https://www.linkedin.com/in/${linkedin}/`;
export const getX = ({ x }: Profile) => (x ? `https://x.com/${x}` : null);
