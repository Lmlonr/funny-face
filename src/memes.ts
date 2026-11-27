// Yüz ifadesine göre "meme ikizi" seçimi (memes.py'nin tarayıcı sürümü).
// FaceLandmarker'ın 52 ifade skorundan birkaç okunabilir özellik çıkarılır (gülümseme, ağız açıklığı, göz kırpma…).
// Her meme'in bu özelliklerle puanlanan bir "ifade profili" vardır; en yüksek puanı alan meme kullanıcının ikizi olur.
import { type Cfg } from "./effects";
import { seed, type FunnyFilter } from "./filter";

type Features = Record<"smile" | "jaw" | "wink" | "blink" | "eyewide" | "brow_up" | "frown" | "pucker" | "squint" | "cheek" | "side", number>;

export function features(bs: Record<string, number>): Features {
  const g = (n: string) => bs[n] ?? 0;
  const avg = (...n: string[]) => n.reduce((a, k) => a + g(k), 0) / n.length;
  const bl = g("eyeBlinkLeft");
  const br = g("eyeBlinkRight");
  return {
    smile: avg("mouthSmileLeft", "mouthSmileRight"),
    jaw: g("jawOpen"),
    wink: Math.min(1, Math.abs(bl - br) * 1.6),
    blink: (bl + br) / 2,
    eyewide: Math.min(1, avg("eyeWideLeft", "eyeWideRight") * 2.5),
    brow_up: Math.min(1, (g("browInnerUp") + avg("browOuterUpLeft", "browOuterUpRight")) * 0.9),
    frown: Math.min(1, (avg("mouthFrownLeft", "mouthFrownRight") + avg("browDownLeft", "browDownRight")) * 1.4),
    pucker: Math.min(1, (g("mouthPucker") + g("mouthFunnel")) * 1.3),
    squint: avg("eyeSquintLeft", "eyeSquintRight"),
    cheek: avg("cheekSquintLeft", "cheekSquintRight"),
    side: Math.min(1, 1.4 * Math.max(avg("eyeLookOutLeft", "eyeLookInRight"), avg("eyeLookInLeft", "eyeLookOutRight"))),
  };
}

export type Meme = {
  id: string;
  name: string;
  line: string;
  img: string; // /memes/<dosya>: src/memes içinde yoksa sayfada gösterilmez
  cfg?: Cfg; // bu meme için çizilen efekt (effects.ts + props.ts)
  filter?: FunnyFilter; // elle çizilmiş filtre (filter.ts)
  score: (f: Features) => number;
};

const m = (id: string, file: string, name: string, line: string, cfg: Cfg, score: (f: Features) => number): Meme => ({
  id,
  name,
  line,
  img: `/memes/${file}`,
  cfg,
  score,
});

// Her meme'in efekti, meme görselindeki hale göre çizilir: süsler (props.ts), yüz çarpıtmaları ve meme'deki yazı.
export const MEMES: Meme[] = [
  m("queen", "queen_dog.jpg", "Queen Dog", "That wink has pure 'you got this queen' energy. Confidence level: maxed out 👑",
    { eyes: 0.3, nose: 0.5, props: ["rainbow", "sparkles"], captionTop: "you got this queen!" },
    f => 3.2 * f.wink + 0.6 * f.smile - 0.8 * f.jaw),
  m("diva", "diva_hamster.jpg", "Diva Hamster", "Sunglasses on, phone on the shoulder. Everything will be ok, diva 😎",
    { cheeks: 0.5, nose: -0.3, props: ["shades"], captionBottom: "everything will be ok u a diva keep going" },
    f => 1.8 * f.pucker + 0.7 * f.squint + 0.35 * (1 - f.smile) - 1.2 * f.jaw),
  m("coffee", "coffee_cat.jpg", "Office Cat", "Your face has that 'coffee before the meeting?' calm. The suit is on ☕",
    { bobble: 0.5, eyes: 0.5, nose: -0.2, props: ["suit"], captionTop: "Coffee?" },
    f => 0.75 - 0.9 * (f.jaw + f.frown + f.wink + f.eyewide) + 0.4 * Math.min(f.smile, 0.35)),
  m("help", "help_dog.jpg", "Paperwork Dog", "This is the face of someone with 47 unread emails and a deadline tomorrow. help 📄",
    { eyes: 0.35, mouth: -0.3, wave: 0.3, captionTop: "help" },
    f => 2.2 * f.frown + 1.2 * f.brow_up + 0.2 * f.blink - 1.2 * f.smile),
  m("scream", "scream_cat.jpg", "Keyboard Screamer", "You are on the same wavelength as the cat yelling at the keyboard. The code did not compile 🙀",
    { mouth: 0.9, eyes: 0.5, chin: 0.45, cheeks: -0.3 },
    f => 3.0 * f.jaw + 0.6 * f.squint + 0.3 * f.frown - 0.6 * f.eyewide - 0.5 * f.smile),
  m("peace", "peace_cat.jpg", "Choose Peace Cat", "Big calm eyes. Nothing is that serious, choose peace 🏞️",
    { eyes: 0.75, bobble: 0.5, nose: 0.3, captionTop: "nothing is that serious. choose peace" },
    f => 0.7 + 0.8 * f.eyewide + 0.4 * Math.min(f.brow_up, 0.5) - 0.9 * (f.jaw + f.frown + f.wink + f.smile)),
  m("fake", "fake_cat.jpg", "Eyes-Closed Cat", "Eyes closed, face to the sun. At least you don't fake yourself 🌿",
    { cheeks: 0.45, bobble: 0.35, nose: 0.2, captionTop: "But at least I don't fake myself" },
    f => 1.8 * f.blink + 1.4 * f.smile - 0.9 * f.jaw - 1.0 * f.wink),
  m("selfie", "selfie_cat.jpg", "Selfie Cat", "That is a car-wash selfie face. Eyes huge, paw too close to the camera 🤳",
    { eyes: 0.8, nose: 0.6, forehead: 0.3, bobble: 0.4 },
    f => 1.6 * f.eyewide + 1.0 * f.jaw + 0.8 * f.brow_up - 0.5 * f.frown - 0.3),
  m("ohhh", "ohhh_bunny.jpg", "Ohhh-Ok Bunny", "Soft bow, blank eyes, zero understanding. \"ohhhh ok\" 🎀",
    { bobble: 0.5, nose: 0.3, eyes: 0.3, props: ["bow"], captionBottom: "\"ohhhh ok\" (i still dont understand)" },
    f => 0.6 + 0.8 * f.eyewide + 0.5 * Math.min(f.brow_up, 0.6) - 0.9 * (f.jaw + f.wink + f.frown) - 0.5 * f.smile),
  m("nap", "nap_bunny.jpg", "Nap-Time Bunny", "You tried your best. It is time for a nap 🛏️",
    { cheeks: 0.55, eyes: -0.3, nose: 0.2, captionTop: "i tried my best", captionBottom: "it's time for a nap" },
    f => 1.6 * f.blink + 0.9 * f.frown + 0.6 * f.squint - 1.0 * f.smile - 0.8 * f.jaw - 0.8 * f.wink),
  m("earphone", "earphone_cat.jpg", "Earphone Cat", "Lost in the music, one earbud in, cord swinging 🎧",
    { nose: 0.4, cheeks: 0.3, mouth: -0.2, props: ["earphone"] },
    f => 1.2 * Math.min(f.smile, 0.5) + 1.2 * f.side + 0.8 * f.squint - 0.9 * f.jaw - 0.5),
  m("boom", "boom_cat.jpg", "Explosion Cat", "Everything is on fire behind you and still that blank stare... Nothing can shake you 💥",
    { eyes: 0.6, nose: 0.2, props: ["flame"] },
    f => 1.5 * f.eyewide + 0.45 - 1.2 * f.smile - 2.0 * f.jaw - 0.8 * f.frown - 1.0 * f.brow_up),
  m("study", "study_cat.jpg", "Study Cat", "That squint says 'one more lecture video and I'll get it'. Focus mode: unlocked 📚",
    { forehead: 0.6, eyes: -0.35, nose: 0.3, captionBottom: "one more video" },
    f => 1.7 * f.squint + 0.9 * f.frown + 0.3 * (1 - f.smile) - 1.0 * f.jaw - 0.8 * f.eyewide - 0.8 * f.cheek),
  m("cry_paper", "crying_paper_cat.jpg", "Crying Paper Cat", "You just read the feedback on your report. All of it. In green 😿",
    { eyes: 0.35, mouth: -0.35, nose: -0.2, props: ["tears"] },
    f => 2.2 * f.frown + 1.6 * f.blink - 1.0 * f.smile - 0.6 * f.jaw - 0.6 * f.brow_up),
  m("cry_kitten", "crying_student_kitten.jpg", "Crying Student Kitten", "Those puppy eyes could get any homework extension. Please, teacher 🥺",
    { eyes: 0.9, bobble: 0.45, nose: -0.3, props: ["tears"] },
    f => 1.6 * f.brow_up + 1.4 * f.pucker + 0.6 * f.frown - 1.0 * f.smile - 0.8 * f.jaw),
  m("journey", "journey_pup.jpg", "Journey Pup", "Calm, a little lost, floating on a magic carpet. You are simply on your journey ☁️",
    { bobble: 0.6, eyes: 0.4, wave: 0.25, captionTop: "on my journey" },
    f => 0.65 + 0.7 * Math.min(f.brow_up, 0.5) - 0.9 * (f.jaw + f.frown + f.wink + f.smile)),
  m("horse", "week_horse.jpg", "What-a-Week Horse", "Eyes wide open, headphones on, soul gone. What a week, huh? 🐴",
    { chin: 0.9, nose: 0.7, eyes: 0.85, props: ["headphones"], captionTop: "what a week, huh?" },
    f => 1.6 * f.eyewide + 1.4 * f.brow_up - 1.2 * f.smile - 1.4 * f.jaw - 0.4),
  m("woke", "woke_bunny.jpg", "Woke-Up Bunny", "Half-closed eyes, wild hair. You woke up like this and honestly? Iconic 🐰",
    { forehead: 0.4, eyes: 0.3, props: ["hair"], captionTop: "woke up like this" },
    f => 1.6 * f.blink + 1.8 * Math.min(f.jaw, 0.8) - 0.8 * f.smile - 0.8 * f.eyewide - 1.5 * f.wink),
  m("workin", "workin_bunny.jpg", "Workin' Hard Bunny", "Serious face, glasses energy. Looks like hard work, is actually a nap 🤓",
    { eyes: 0.3, nose: 0.3, props: ["glasses"], captionBottom: "workin hard" },
    f => 0.7 + 0.5 * Math.min(f.squint, 0.4) - 0.9 * (f.jaw + f.wink + f.eyewide + f.smile)),
  m("coaster", "coaster_dog.jpg", "Roller Coaster Dog", "Hands up, zero thoughts. How can you act your age? You've never been this age before 🎢",
    { mouth: 0.6, joker: 0.4, eyes: 0.4, captionTop: "How can I act my age?", captionBottom: "I've never been this age before" },
    f => 1.4 * f.smile + 1.5 * f.brow_up + 0.8 * f.jaw - 0.6 * f.frown - 0.8 * f.eyewide),
  m("bear", "party_bear.jpg", "Party Bear", "Party hat on, face completely serious. Your age is getting serious, you are not 🎂",
    { potato: 0.25, nose: 0.5, props: ["partyhat"], captionTop: "when your age is getting serious but you're not" },
    f => 0.72 + 0.4 * Math.min(f.frown, 0.3) - 1.0 * (f.smile + f.jaw + f.wink + f.eyewide + f.brow_up)),
  m("chicken", "chicken_pot.jpg", "Mentally-Here Chicken", "Your body is here, your eyes are looking somewhere else. Mentally you're in a pot at sea 🐔",
    { nose: 0.5, eyes: 0.4, googly: 0.5, props: ["comb"], captionTop: "mentally i'm here" },
    f => 2.6 * f.side + 0.2 * (1 - f.smile) - 0.8 * f.jaw),
  m("dead", "dead_inside_dog.jpg", "Dead Inside Dog", "Droopy eyes, blanket mode on. If you are dead inside... go outside 🧣",
    { eyes: 0.3, nose: 0.3, props: ["hood", "cateye"], captionTop: "if you are dead inside", captionBottom: "go outside" },
    f => 1.4 * f.blink + 1.1 * f.brow_up - 1.0 * f.smile - 1.2 * f.jaw - 0.5 * f.frown - 1.2 * f.wink),
  m("chill", "chill_chihuahua.jpg", "Chill Chihuahua", "Big eyes, tiny smile. Mentally ill but totally chill 🤠",
    { eyes: 0.8, nose: -0.2, props: ["cowboy"], captionTop: "mentally ill", captionBottom: "but totally chill" },
    f => 1.5 * f.eyewide + 1.4 * Math.min(f.smile, 0.45) - 1.0 * f.jaw - 0.8 * Math.max(f.smile - 0.6, 0)),
  m("sunshine", "sunshine_chihuahua.jpg", "Sunshine Chihuahua", "That grin is all teeth and zero innocence. Goodmorning sunshine, wakey wakey 🌞",
    { mouth: 0.6, joker: 0.5, eyes: 0.5, props: ["sunrays"], captionTop: "Goodmorning Sunshine", captionBottom: "Wakey Wakey" },
    f => 2.0 * f.smile + 1.6 * Math.min(f.jaw, 0.45) + 0.6 * f.squint - 0.8 * f.brow_up),
];

/** Fotoğrafa en çok benzeyen meme. İfade okunamazsa fotoğraftan türetilen sabit sayı seçer. */
export function pickMeme(canvas: HTMLCanvasElement, bs: Record<string, number> | null): Meme {
  const s = seed(canvas); // aynı fotoğraf hep aynı sonucu versin
  if (!bs) return MEMES[Math.min(MEMES.length - 1, Math.floor(s * MEMES.length))]!;
  const f = features(bs);
  return MEMES.map((x, i) => ({ x, v: x.score(f) + 0.22 * ((s * 7.31 + i * 0.618) % 1) })).sort((a, b) => b.v - a.v)[0]!.x;
}
