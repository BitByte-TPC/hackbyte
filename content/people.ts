/** The people with a photo, and where to find them. Their names are in CREW, in site.ts. */
import { CREW, CREW_GROUPS, type CrewGroup } from "./site";

/**
 * One picture per group, with a square of 288 px for every person in the order of CREW. To change
 * one: `npm run set-photo -- mentors 3 photo.jpg`.
 */
export const PHOTO_SHEETS: Record<CrewGroup, { file: string; columns: number; rows: number }> = {
  Organisers: { file: "organisers", columns: 7, rows: 3 },
  Speakers: { file: "speakers", columns: 3, rows: 1 },
  Mentors: { file: "mentors", columns: 7, rows: 2 },
  Alumni: { file: "alumni", columns: 7, rows: 3 },
};

export interface Person {
  name: string;
  group: CrewGroup;
  /** Which square of the picture is theirs. */
  cell: number;
}

export const PEOPLE: Person[] = CREW_GROUPS.flatMap((group) =>
  CREW[group].map((name, cell) => ({ name, group, cell })),
);

export interface Profile {
  /** Their names on LinkedIn and X. */
  linkedin: string;
  x?: string;
  /** What they do, as on their LinkedIn in December 2026. Without it the card shows their role here. */
  title?: string;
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
  "Urvi Bhanushali": { linkedin: "urvibh", title: "Software Engineer, Meta" },
  "Ayo Oni": { linkedin: "ayokunle-oni", title: "Hardware Program Manager, Apple" },
  "Sunil Khemka": {
    linkedin: "sunilkhemka",
    x: "beyondearth",
    title: "Senior Engineering Lead, Capital One",
  },
  Sanidhya: {
    linkedin: "sanidhyagoel18",
    x: "SanidhyaGoel18",
    title: "Hackathon Community Manager, MLH",
  },
  "Anjana Sankar": { linkedin: "anjana-sankar-1ba508243", title: "Coach, MLH" },
  "Vedant Jain": {
    linkedin: "vedant-jain-781006145",
    x: "vedantj_03",
    title: "Fullstack Engineer, GitLab",
  },
  "Jay Gala": { linkedin: "jaykishorgala", x: "jaygala223", title: "Research Fellow, Microsoft" },
  "Siddhant Khare": {
    linkedin: "siddhantkhare24",
    x: "Siddhant_K_code",
    title: "Senior Software Engineer, Okta",
  },
  "Ajwad Shaikh": {
    linkedin: "ajwad-shaikh",
    x: "AjwadShaikh3",
    title: "Software Engineer, Amazon",
  },
  "Avinal Kumar": { linkedin: "avinal", x: "Avinal_", title: "Software Engineer, Red Hat" },
  "Harshit Singh": { linkedin: "helios1101", x: "helios1101", title: "Software Engineer, Amazon" },
  "Mitesh Kumar": {
    linkedin: "mitesh-kumar-b0818b143",
    x: "itnmitesh",
    title: "Senior Software Engineer, Red Hat",
  },
  "Mohd Toukir Khan": {
    linkedin: "toukirkhan",
    x: "toukirkhan_",
    title: "Partnerships and Open Source, CodeDay",
  },
  "Naman Bansal": {
    linkedin: "namanbansal013",
    x: "namanbansal0013",
    title: "Software Engineer, Microsoft",
  },
  "Neelu Gupta": { linkedin: "neelu-gupta", x: "gptneelu", title: "Computer Scientist, Adobe" },
  "Nikhil Mankani": { linkedin: "nikhilmankani", x: "niksm07", title: "Senior AI Engineer, Deriv" },
  "Aishwarya Nathani": {
    linkedin: "aishwarya-nathani",
    title: "Senior AI Engineer, MultiBank Group",
  },
  "Eshaan Modi": { linkedin: "eshaan-modi-a9a602253", x: "eshaan_modi" },
  "Aditya Kumar Gupta": { linkedin: "aditya-kumar-gupta-b52a9426b", x: "KumarAdity61683" },
  "Rishi Godre": { linkedin: "rishi-godre-31323624b", x: "rishi_godre" },
  "Pratik Solanki": { linkedin: "pratik-solanki-a140a7257" },
  "Joyee Biswas": { linkedin: "joyee-biswas-807b53258", x: "joyee6biswas" },
  "Akshay Behl": { linkedin: "akshay-behl-450661258", x: "akshay01571747" },
  "Samriddhi Sharma": { linkedin: "samriddhi-sharma-b07b81254", x: "_heyyysam_" },
  "Divyansh Bisht": { linkedin: "divyansh-bisht-1294b1264", x: "Heybooguesswha1" },
  "Uttara Kamat": { linkedin: "uttara-kamat", x: "uttaraaaa_" },
  "Akash Paloju": { linkedin: "akash-paloju", x: "Akash_Paloju" },
  "Revathy Raj": { linkedin: "revathy-raj-n-662187272" },
  "Samaksh Agarwal": { linkedin: "samaksh1agarwal", x: "SamakshAgg1112" },
  "Rahul R Nadkarni": { linkedin: "rahul-r-nadkarni", x: "irahul_r_n" },
  "Agrim Gupta": { linkedin: "agrim-gupta-203570265", x: "agrxmm" },
  "Shreyans Katariya": { linkedin: "shreyans-katariya-blue", x: "Shreyans79111" },
  "Rishikesh Kuppala": { linkedin: "rishikesh-kuppala", x: "Rishike89765470" },
  "Aarav Jain": { linkedin: "aarav-jain-094a77258" },
  "Kushagra Gupta": { linkedin: "kushagra-gupta-22b73324a", x: "Kushdapush5" },
  "Dhruv Parmar": { linkedin: "dhruv-parmar-61b31226b" },
  "Abhijay Rawat": { linkedin: "abhijayrawat" },
};

export const getLinkedIn = ({ linkedin }: Profile) => `https://www.linkedin.com/in/${linkedin}/`;
export const getX = ({ x }: Profile) => (x ? `https://x.com/${x}` : null);

const ROLES: Record<CrewGroup, string> = {
  Organisers: "Organiser",
  Speakers: "Speaker",
  Mentors: "Mentor",
  Alumni: "Past organiser",
};

export const getTitle = ({ name, group }: Person) => PROFILES[name]?.title ?? ROLES[group];
