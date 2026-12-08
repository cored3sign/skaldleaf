// Line drawings for the project header: one style, stroke only, drawn in a 100 × 100 box.
// A story gets the drawing whose keywords best match it, or the one the writer chose.
import type { Format } from "./pipeline";
import type { Story } from "./types";

/** A stroke path, optionally rotated about the centre or dashed. */
export type EmblemPath = string | { d: string; rotate?: number; dash?: string };
export interface Emblem {
  id: string;
  label: string;
  keywords: readonly string[];
  paths: readonly EmblemPath[];
}

const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;
const ellipse = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;
const star = (x: number, y: number, s = 3) => `M${x} ${y - s} v${2 * s} M${x - s} ${y} h${2 * s}`;

/** Listed most specific first: a tie goes to the earlier drawing. */
export const EMBLEMS: readonly Emblem[] = [
  { id: "lighthouse", label: "Lighthouse", keywords: ["lighthouse", "harbor", "harbour", "beacon", "keeper", "coast"], paths: ["M40 88 L44 40 H56 L60 88 Z", "M38 40 H62", "M44 40 V24 H56 V40", "M42 24 L50 16 L58 24 Z", "M42.6 56 H57.4", "M41.4 72 H58.6", "M58 28 L86 20", "M58 32 L86 40", "M42 28 L14 20", "M42 32 L14 40", "M24 88 H76", "M47 88 V82 a3 3 0 0 1 6 0 V88"] },
  { id: "arch", label: "Cathedral arch", keywords: ["cathedral", "church", "temple", "shrine", "architect", "architecture", "buried", "underground", "dig", "religion", "religious", "god", "cult", "dogma", "faith", "worship"], paths: ["M26 88 V44 Q26 16 50 12 Q74 16 74 44 V88", "M36 88 V48 Q36 28 50 24 Q64 28 64 48 V88", circle(50, 40, 6), "M50 34 V46 M44 40 H56", "M16 88 H84", "M42 88 V80 H58 V88"] },
  { id: "cat", label: "Cat", keywords: ["cat", "cats", "kitty", "kitten", "feline"], paths: ["M28 50 C28 68 38 78 50 78 C62 78 72 68 72 50 L74 24 L60 36 C54 34 46 34 40 36 L26 24 Z", "M38 52 Q42 48 46 52 Q42 56 38 52 Z", "M54 52 Q58 48 62 52 Q58 56 54 52 Z", "M48 62 L50 64 L52 62 Z", "M50 64 Q46 68 42 66 M50 64 Q54 68 58 66", "M20 58 L36 60 M20 64 L36 63 M80 58 L64 60 M80 64 L64 63"] },
  { id: "robot", label: "Robot", keywords: ["robot", "robots", "ai", "android", "machine", "machines", "artificial", "companion", "cyborg", "algorithm", "drone", "drones"], paths: ["M34 34 H66 Q70 34 70 38 V64 Q70 68 66 68 H34 Q30 68 30 64 V38 Q30 34 34 34 Z", circle(42, 48, 4), circle(58, 48, 4), "M42 59 H58 M46 57 V61 M50 57 V61 M54 57 V61", "M50 34 V24", circle(50, 21, 3), "M30 46 H24 V56 H30 M70 46 H76 V56 H70", "M42 68 V74 H58 V68", "M26 86 Q26 76 36 76 H64 Q74 76 74 86"] },
  { id: "cube", label: "Wireframe cube", keywords: ["simulation", "simulated", "virtual", "augmented", "parallel", "matrix", "digital", "computer", "code", "pixel"], paths: ["M30 40 H62 V72 H30 Z", "M40 28 H72 V60 H40 Z", "M30 40 L40 28 M62 40 L72 28 M62 72 L72 60 M30 72 L40 60", "M16 20 h4 v4 h-4 Z", "M82 78 h4 v4 h-4 Z", "M84 18 h3 v3 h-3 Z", "M14 82 h3 v3 h-3 Z"] },
  { id: "ufo", label: "Flying saucer", keywords: ["alien", "aliens", "ufo", "abduction", "invasion", "extraterrestrial"], paths: ["M38 44 Q38 30 50 30 Q62 30 62 44", "M16 50 Q50 34 84 50 Q50 62 16 50 Z", circle(34, 50, 2), circle(50, 53, 2), circle(66, 50, 2), { d: "M40 58 L28 88 H72 L60 58", dash: "3 4" }, star(18, 22), star(84, 24, 2)] },
  { id: "rocket", label: "Rocket", keywords: ["rocket", "mars", "launch", "spaceship", "astronaut", "colony", "elevator"], paths: ["M50 12 C62 24 64 44 60 66 H40 C36 44 38 24 50 12 Z", circle(50, 38, 6), "M40 56 L30 70 L40 68", "M60 56 L70 70 L60 68", "M44 66 Q50 86 56 66", "M47 66 Q50 78 53 66", star(18, 24), star(82, 42)] },
  { id: "planet", label: "Ringed planet", keywords: ["planet", "space", "universe", "cosmic", "cosmos", "galaxy", "stars", "orbit", "entropy", "eternity"], paths: [circle(50, 50, 20), { d: ellipse(50, 50, 36, 9), rotate: -18 }, star(18, 20), star(84, 80), star(82, 18, 2), circle(22, 76, 1.5)] },
  { id: "dna", label: "Double helix", keywords: ["species", "evolution", "gene", "genes", "genetic", "dna", "human", "humanity", "humans", "clone", "biology"], paths: ["M38 12 C62 24 62 38 50 50 C38 62 38 76 62 88", "M62 12 C38 24 38 38 50 50 C62 62 62 76 38 88", "M44 20 H56 M42 30 H58 M45 40 H55 M45 60 H55 M42 70 H58 M44 80 H56"] },
  { id: "atom", label: "Atom", keywords: ["science", "scientist", "research", "researcher", "researchers", "physics", "gravity", "experiment", "lab", "laboratory", "quantum"], paths: [circle(50, 50, 4), { d: ellipse(50, 50, 34, 12) }, { d: ellipse(50, 50, 34, 12), rotate: 60 }, { d: ellipse(50, 50, 34, 12), rotate: -60 }] },
  { id: "hourglass", label: "Hourglass", keywords: ["aging", "ageing", "immortal", "immortality", "mortality", "cure", "lifespan", "youth", "forever", "eternal"], paths: ["M32 16 H68 M32 84 H68", "M36 16 C36 38 50 42 50 50 C50 58 36 62 36 84", "M64 16 C64 38 50 42 50 50 C50 58 64 62 64 84", "M42 32 H58", "M50 52 V70", "M42 82 Q50 70 58 82"] },
  { id: "skull", label: "Skull", keywords: ["death", "dead", "die", "dies", "dying", "killer", "kill", "murder", "murdered", "grim", "reaper", "harvest"], paths: ["M30 54 C24 32 38 16 50 16 C62 16 76 32 70 54 C68 60 64 62 62 64 V74 H38 V64 C36 62 32 60 30 54 Z", circle(41, 46, 6), circle(59, 46, 6), "M50 54 L46 60 H54 Z", "M44 64 V74 M50 64 V74 M56 64 V74"] },
  { id: "ghost", label: "Ghost", keywords: ["ghost", "ghosts", "haunted", "haunting", "spirit", "spirits", "afterlife", "supernatural", "soul"], paths: ["M30 84 V44 C30 26 40 16 50 16 C60 16 70 26 70 44 V84 L63 78 L56 84 L50 78 L44 84 L37 78 Z", "M42 42 V48 M58 42 V48", circle(50, 58, 3)] },
  { id: "clock", label: "Clock", keywords: ["time", "clock", "traveler", "traveller", "history", "historical", "era", "eras", "century", "past", "deadline"], paths: [circle(50, 52, 30), "M50 52 V34 M50 52 L64 60", "M50 26 V30 M50 74 V78 M24 52 H28 M72 52 H76", "M30 26 L24 20 M70 26 L76 20", "M40 84 L36 90 M60 84 L64 90"] },
  { id: "spiral", label: "Spiral", keywords: ["madness", "mind", "minds", "mental", "therapy", "therapist", "personality", "personalities", "loop", "repeat", "rinse", "dream", "dreams", "obsession", "psychology"], paths: ["M50 50 a3 3 0 0 1 6 0 a6 6 0 0 1 -12 0 a9 9 0 0 1 18 0 a12 12 0 0 1 -24 0 a15 15 0 0 1 30 0 a18 18 0 0 1 -36 0 a21 21 0 0 1 42 0 a24 24 0 0 1 -48 0"] },
  { id: "eye", label: "Eye", keywords: ["watch", "watching", "watched", "surveillance", "seer", "prophecy", "prophetic", "vision", "visions", "spy", "secretly"], paths: ["M14 50 Q50 18 86 50 Q50 82 14 50 Z", circle(50, 50, 12), circle(50, 50, 4), "M50 22 V14 M34 26 L30 19 M66 26 L70 19 M22 34 L16 29 M78 34 L84 29"] },
  { id: "heart", label: "Heart", keywords: ["love", "romance", "romantic", "partner", "match", "relationship", "marriage", "wife", "husband", "dating", "lover", "lovers"], paths: ["M50 80 C20 60 14 42 24 30 C32 20 46 22 50 34 C54 22 68 20 76 30 C86 42 80 60 50 80 Z", "M30 40 C30 34 34 30 38 30", star(82, 18), star(18, 76, 2)] },
  { id: "flame", label: "Flame", keywords: ["rage", "anger", "angry", "fire", "burn", "burning", "tantrum", "passion", "revenge", "furnace"], paths: ["M50 86 C30 86 22 70 30 54 C34 46 40 42 40 30 C48 36 52 44 50 52 C56 48 58 40 56 32 C70 42 78 58 72 72 C68 80 60 86 50 86 Z", "M50 80 C42 80 38 72 42 66 C44 62 48 60 48 54 C54 60 60 66 56 74 C55 78 52 80 50 80 Z"] },
  { id: "car", label: "Car", keywords: ["car", "cars", "road", "crash", "drive", "driver", "driving", "highway", "traffic", "porsche"], paths: ["M14 64 V54 Q14 50 20 48 L32 46 L42 34 H66 L76 46 Q86 48 86 54 V64 Z", "M38 46 L45 38 H54 V46 Z", "M58 38 H64 L72 46 H58 Z", circle(30, 64, 7), circle(70, 64, 7), "M6 80 H94", "M20 88 H30 M44 88 H54 M68 88 H78"] },
  { id: "vase", label: "Glass vessel", keywords: ["glass", "glassblower", "glassblowers", "fragile", "vase", "bottle", "potion", "ceramic"], paths: ["M40 16 H60", "M42 16 C42 26 46 28 46 34 C30 42 26 60 34 74 C38 82 62 82 66 74 C74 60 70 42 54 34 C54 28 58 26 58 16", "M38 52 Q36 62 42 70", "M34 86 H66"] },
  { id: "lantern", label: "Lantern", keywords: ["lantern", "lamp", "lamps", "lamplighter", "candle", "darkness", "darkened", "light", "memory", "memories"], paths: ["M44 22 V16 Q50 8 56 16 V22", "M36 28 L42 22 H58 L64 28 Z", "M38 28 V68 H62 V28", "M50 58 C44 52 48 44 50 38 C52 44 56 52 50 58 Z", "M34 68 H66 V74 H34 Z", "M24 46 H16 M84 46 H76 M28 30 L22 24 M72 30 L78 24"] },
  { id: "ship", label: "Sailing ship", keywords: ["ship", "ships", "boat", "ferry", "sail", "sailing", "sea", "ocean", "voyage", "pirate", "pirates", "island"], paths: ["M18 66 H82 L74 78 H26 Z", "M50 66 V14", "M50 18 L74 60 H50", "M50 24 L30 60 H50", "M50 14 L58 17 L50 20", "M10 86 q7 -5 14 0 t14 0 t14 0 t14 0 t14 0 t14 0"] },
  { id: "wave", label: "Wave", keywords: ["water", "wet", "flood", "rain", "swim", "tide", "tides", "river", "drown", "surf"], paths: ["M10 70 C26 70 28 40 50 34 C66 30 76 40 70 50 C64 58 52 52 56 44", "M10 80 Q20 74 30 80 T50 80 T70 80 T90 80", "M78 26 v4 M86 34 v4"] },
  { id: "crown", label: "Crown", keywords: ["king", "kings", "kingdom", "kingdoms", "queen", "royal", "royalty", "empire", "throne", "prince", "princess"], paths: ["M22 70 L18 36 L36 50 L50 26 L64 50 L82 36 L78 70 Z", "M22 70 H78 V78 H22 Z", circle(18, 33, 3), circle(50, 23, 3), circle(82, 33, 3)] },
  { id: "sword", label: "Sword", keywords: ["knight", "knights", "battle", "war", "warrior", "quest", "campaign", "sword", "fight", "fighter"], paths: ["M50 10 L56 18 V64 H44 V18 Z", "M50 20 V60", "M32 64 H68 Q70 68 68 70 H32 Q30 68 32 64 Z", "M46 70 V84 H54 V70", circle(50, 88, 4)] },
  { id: "compass", label: "Compass", keywords: ["map", "maps", "explore", "explorer", "expedition", "adventure", "lost", "journey", "travel", "nowhere"], paths: [circle(50, 50, 32), "M50 24 L56 50 L50 76 L44 50 Z", "M44 50 H56", "M50 14 V18 M50 82 V86 M14 50 H18 M82 50 H86"] },
  { id: "mountain", label: "Mountains", keywords: ["mountain", "mountains", "climb", "wilderness", "desert", "frontier", "peak", "valley"], paths: ["M10 80 L38 36 L52 56 L64 42 L90 80 Z", "M31 47 L38 36 L45 47 L41 44 L38 48 L35 44 Z", circle(74, 24, 7)] },
  { id: "tree", label: "Tree", keywords: ["tree", "trees", "forest", "nature", "garden", "roots", "seed", "seeds", "grow", "growing"], paths: ["M50 14 C64 14 72 26 68 34 C80 36 82 52 70 56 C66 64 54 62 50 58 C46 62 34 64 30 56 C18 52 20 36 32 34 C28 26 36 14 50 14 Z", "M47 86 C48 74 48 66 46 58 M53 86 C52 74 52 66 54 58", "M50 58 V46 M50 52 L58 44 M50 54 L42 48", "M30 86 H70"] },
  { id: "globe", label: "Globe", keywords: ["earth", "world", "global", "planetwide", "climate", "nations", "society"], paths: [circle(50, 50, 32), ellipse(50, 50, 14, 32), "M18 50 H82", "M22 36 Q50 42 78 36", "M22 64 Q50 58 78 64"] },
  { id: "moon", label: "Moon and stars", keywords: ["night", "moon", "sleep", "sleeping", "nightmare", "dark", "insomnia", "lunar"], paths: ["M58 18 A32 32 0 1 0 82 64 A26 26 0 1 1 58 18 Z", star(24, 26, 4), star(80, 28), star(34, 82, 2.5)] },
  { id: "bird", label: "Birds in flight", keywords: ["bird", "birds", "fly", "flying", "flight", "wings", "freedom", "escape", "sky"], paths: ["M18 48 Q34 34 50 50 Q66 34 82 48", "M60 26 Q66 20 72 26 Q78 20 84 26", "M24 74 Q29 69 34 74 Q39 69 44 74"] },
  { id: "kite", label: "Kite", keywords: ["child", "children", "childhood", "boy", "girl", "kid", "kids", "imaginary", "imagination", "playmate", "toy", "genius"], paths: ["M50 12 L72 40 L50 70 L28 40 Z", "M50 12 V70 M28 40 H72", "M50 70 C40 78 60 82 50 92", "M44 78 L50 80 L44 82", "M56 85 L50 87 L56 89"] },
  { id: "house", label: "House", keywords: ["house", "home", "family", "families", "suburban", "suburbs", "neighborhood", "neighbourhood", "homemade", "parents", "dad", "mom", "mother", "father"], paths: ["M24 50 L50 26 L76 50", "M30 45 V80 H70 V45", "M45 80 V64 H55 V80", "M58 52 H66 V60 H58 Z", "M62 38 V28 H68 V43", "M65 22 q3 -4 0 -8 q-3 -4 0 -8", "M18 80 H82"] },
  { id: "door", label: "Open door", keywords: ["door", "portal", "dimension", "dimensions", "threshold", "gateway", "otherworld"], paths: ["M30 88 V20 H70 V88", "M30 20 L18 26 V84 L30 88", circle(22, 56, 1.5), "M38 88 L46 60 M50 88 V58 M62 88 L54 60", "M10 88 H84"] },
  { id: "attache", label: "Attaché case", keywords: ["office", "boss", "job", "corporate", "company", "employee", "employees", "work", "career", "business", "startup"], paths: ["M18 38 H82 V78 H18 Z", "M40 38 V30 H60 V38", "M18 52 H82", "M46 48 H54 V56 H46 Z"] },
  { id: "mask", label: "Stage mask", keywords: ["comedy", "satire", "parody", "theater", "persona", "identity", "actor", "actors", "performance", "fake"], paths: ["M28 22 H72 V48 C72 66 62 78 50 78 C38 78 28 66 28 48 Z", "M36 40 Q41 35 46 40 Q41 44 36 40 Z", "M54 40 Q59 35 64 40 Q59 44 54 40 Z", "M38 58 Q50 70 62 58", "M28 30 L16 26 M72 30 L84 26"] },
  { id: "music", label: "Music notes", keywords: ["music", "musician", "rock", "band", "song", "songs", "singer", "concert", "guitar"], paths: ["M36 70 V28 L70 20 V62", "M36 36 L70 28", { d: ellipse(30, 70, 7, 5), rotate: 0 }, ellipse(64, 62, 7, 5), "M14 86 H86"] },
  { id: "key", label: "Key", keywords: ["secret", "secrets", "key", "lock", "locked", "mystery", "mysterious", "hidden", "heist", "vault"], paths: [circle(30, 50, 12), circle(30, 50, 4), "M42 50 H84", "M74 50 V60 M80 50 V58 M68 50 V56"] },
  { id: "quill", label: "Quill", keywords: ["writer", "writers", "screenwriter", "script", "novelist", "author", "poet", "poem", "journal", "letter", "letters", "ledger"], paths: ["M78 14 C50 20 34 40 30 70 C46 62 64 46 78 14 Z", "M70 24 L32 68", "M30 70 L24 84", "M18 88 Q34 82 50 88 T82 88"] },
  { id: "clapper", label: "Clapperboard", keywords: ["film", "films", "movie", "movies", "filmmaker", "camera", "director", "hollywood", "documentary"], paths: ["M20 44 H80 V82 H20 Z", "M20 36 H80 V44 H20 Z", "M30 36 L34 44 M42 36 L46 44 M54 36 L58 44 M66 36 L70 44", "M20 36 L74 22 L76 30 L22 44", "M28 56 H72 M28 66 H60 M28 74 H50"] },
  { id: "book", label: "Open book", keywords: ["book", "books", "novel", "library", "archive", "librarian"], paths: ["M50 30 C40 24 26 24 16 28 V76 C26 72 40 72 50 78 C60 72 74 72 84 76 V28 C74 24 60 24 50 30 Z", "M50 30 V78", "M24 38 Q32 36 42 38 M24 48 Q32 46 42 48 M24 58 Q32 56 42 58", "M58 38 Q68 36 76 38 M58 48 Q68 46 76 48 M58 58 Q68 56 76 58"] },
  { id: "dice", label: "Dice", keywords: ["game", "games", "gaming", "play", "player", "players", "rpg", "dice", "gamble", "luck", "chance"], paths: ["M22 42 H52 V72 H22 Z", circle(30, 50, 2.5), circle(37, 57, 2.5), circle(44, 64, 2.5), "M56 30 L74 22 L90 32 L72 40 Z", "M56 30 V52 L72 62 V40", "M72 62 L90 52 V32", circle(73, 31, 2)] },
];

const FALLBACK: Record<Format, string> = { film: "clapper", book: "book", game: "dice" };
const byId = new Map(EMBLEMS.map((e) => [e.id, e]));

export const isEmblemId = (v: unknown): v is string => typeof v === "string" && byId.has(v);

const words = (text: string | undefined): string[] => (text ?? "").toLowerCase().match(/[a-z]+/g) ?? [];
const hit = (word: string, kw: string) => word === kw || word === `${kw}s` || word === `${kw}es` || (kw.length >= 5 && word.startsWith(kw));

/** The drawing that best fits a story's own words, or its format's drawing when nothing fits. */
export function pickEmblem(story: Pick<Story, "title" | "logline" | "genre" | "tone" | "format">): string {
  const title = words(story.title);
  const logline = words(story.logline);
  const rest = [...words(story.genre), ...words(story.tone)];
  let best = { id: FALLBACK[story.format], score: 0 };
  for (const e of EMBLEMS) {
    // Each matching word counts once, so keywords that share a stem don't stack.
    const inTitle = title.filter((w) => e.keywords.some((kw) => hit(w, kw) || (kw.length >= 5 && w.includes(kw)))).length;
    const inLogline = logline.filter((w) => e.keywords.some((kw) => hit(w, kw))).length;
    const inRest = rest.filter((w) => e.keywords.some((kw) => hit(w, kw))).length;
    const score = 3 * inTitle + 2 * inLogline + inRest;
    if (score > best.score) best = { id: e.id, score };
  }
  return best.id;
}

/** The writer's chosen drawing, or the automatic one. */
export const emblemFor = (story: Story): Emblem => byId.get(story.emblem && byId.has(story.emblem) ? story.emblem : pickEmblem(story))!;
