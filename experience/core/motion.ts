/**
 * How much may move. This follows the system setting until the visitor uses the switch in the menu,
 * and that choice is remembered.
 */
const STORAGE_KEY = "hb-motion";
const system = matchMedia("(prefers-reduced-motion: reduce)");

type Choice = "less" | "full";

function readChoice(): Choice | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "less" || saved === "full" ? saved : null;
  } catch {
    return null;
  }
}

function saveChoice(value: Choice) {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    console.info("Storage is blocked, so the motion choice lasts for this visit only.");
  }
}

let choice = readChoice();
const listeners: ((isReduced: boolean) => void)[] = [];
const announce = () => listeners.forEach((listener) => listener(motion.isReduced));

export const motion = {
  get isReduced() {
    return choice ? choice === "less" : system.matches;
  },

  toggle() {
    choice = motion.isReduced ? "full" : "less";
    saveChoice(choice);
    announce();
  },

  /** Also runs once right away. */
  onChange(listener: (isReduced: boolean) => void) {
    listeners.push(listener);
    listener(motion.isReduced);
  },
};

system.addEventListener("change", announce);
