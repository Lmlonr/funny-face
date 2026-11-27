// Kişinin yüz ifadesine en yakın meme'yi seçer (eski memes.ts puanlaması).
// Her gösteride filtreler tekrarsız dağıtılır: en iyi eşleşmeler önce atanır, 31 filtre bitince torba yenilenir.
import { FILTERS, type FunnyFilter } from "./filter";
import { features, MEMES } from "./memes";

type Features = ReturnType<typeof features>;
type Score = (f: Features) => number;

// Eski puanlaması olmayan (yeni meme'li) tarifler için özel puanlar: ifade -> o meme'e benzerlik
const OVERRIDE: Record<string, Score> = {
  glamDuck: f => 1.6 * f.blink + 1.0 * f.smile + 0.5 * f.pucker - 1.0 * f.jaw,
  droolCat: f => 1.6 * f.jaw + 1.2 * f.eyewide + 0.4 * f.brow_up - 0.6 * f.smile,
  clownCat: f => 2.2 * f.frown + 1.6 * f.brow_up + 0.5 * f.jaw - 1.6 * f.smile,
  mindBlown: f => 1.6 * f.eyewide + 1.4 * f.jaw + 0.8 * f.brow_up - 0.6 * f.frown,
  handsUp: f => 2.4 * f.jaw + 1.4 * f.frown + 0.6 * f.brow_up - 0.8 * f.smile,
  heartbreak: f => 2.0 * f.frown + 1.2 * f.brow_up + 0.6 * f.blink - 1.0 * f.smile - 0.6 * f.jaw,
  bigGlasses: f => 1.2 * f.eyewide + 0.8 * f.squint - 1.0 * f.jaw - 0.5 * f.smile + 0.2,
  boomParty: f => 0.7 - 1.0 * (f.jaw + f.wink + f.smile + f.eyewide + f.brow_up) + 0.4 * f.frown,
  peaceSign: f => 2.2 * f.frown + 1.2 * f.squint - 1.0 * f.smile - 0.8 * f.jaw,
  flowerDog: f => 2.4 * f.smile + 1.0 * f.jaw + 0.6 * f.cheek - 0.8 * f.frown,
  muppet: f => 1.8 * f.eyewide + 1.2 * f.brow_up - 1.0 * f.smile - 0.5 * f.jaw,
  fairyHorse: f => 1.2 * f.pucker + 1.0 * f.side + 0.3 - 1.0 * f.jaw - 0.4 * f.smile,
  meadowCat: f => 2.2 * f.smile + 1.4 * f.cheek + 0.6 * f.jaw - 0.8 * f.frown,
  confused: f => 1.6 * f.side + 1.6 * f.brow_up + 0.5 * f.squint - 1.0 * f.smile,
};

const byImg = new Map(MEMES.map(m => [m.img, m.score] as const));
const scoreOf = (flt: FunnyFilter): Score => OVERRIDE[flt.id] ?? byImg.get(flt.meme) ?? (() => 0);

export type Person = { expr: Record<string, number> | null; seed: number };

/** Her kişiye bir filtre (aynı sırayla). İfadesi okunamayanlara fotoğraftan türeyen sabit sayıyla dağıtılır. */
export function matchFilters(people: Person[], allowed: (f: FunnyFilter) => boolean = () => true): FunnyFilter[] {
  const out: (FunnyFilter | undefined)[] = new Array(people.length).fill(undefined);
  const feats = people.map(p => (p.expr ? features(p.expr) : null));
  let left = people.map((_, i) => i);
  const pool = FILTERS.filter(allowed).length ? FILTERS.filter(allowed) : FILTERS;
  let bag = [...pool];
  while (left.length) {
    if (bag.length === 0) bag = [...pool];
    let best = { pi: 0, fi: 0, v: -Infinity };
    for (const pi of left) {
      bag.forEach((flt, fi) => {
        // küçük, sabit bir "tuz": aynı puandakilerde farklı kişilere farklı sonuç
        const salt = 0.22 * ((people[pi]!.seed * 7.31 + fi * 0.618) % 1);
        const v = (feats[pi] ? scoreOf(flt)(feats[pi]!) : 0) + salt;
        if (v > best.v) best = { pi, fi, v };
      });
    }
    out[best.pi] = bag.splice(best.fi, 1)[0]!;
    left = left.filter(i => i !== best.pi);
  }
  return out as FunnyFilter[];
}
