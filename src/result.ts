// Fotoğraf → meme eşleştirme → efekt. Bilgisayardaki sayfalar (showroom, results) kullanır.
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { applyEffects, scaleFace } from "./effects";
import { createDetector, createExpressionReader, filterCanvas, readFace, type Detector } from "./filter";
import { encodeGif } from "./gif";
import { pickMeme } from "./memes";

const MAX_SIDE = 1000;

// Modeller bir kez, ilk ihtiyaçta yüklenir
let models: Promise<[Detector | null, FaceLandmarker | null]> | undefined;
export const loadModels = () =>
  (models ??= Promise.all([createDetector().catch(() => null), createExpressionReader().catch(() => null)]));

export type Result = {
  before: HTMLCanvasElement;
  after: HTMLCanvasElement;
  name: string; // eşleşen meme
  line: string;
  img: string; // meme görselinin adresi
  faces: number;
  // Animasyon karesi: pulse = efekt gücü çarpanı (0..1), phase = faz (radyan), maxW = çıktı genişliği
  frame: (pulse: number, phase: number, maxW: number) => HTMLCanvasElement;
};

export function scaled(c: HTMLCanvasElement, w: number) {
  const k = Math.min(1, w / c.width);
  const o = document.createElement("canvas");
  o.width = Math.round(c.width * k);
  o.height = Math.round(c.height * k);
  o.getContext("2d")!.drawImage(c, 0, 0, o.width, o.height);
  return o;
}

/** Fotoğraf dosyası → tuval (EXIF yönü uygulanır, en uzun kenar 1000 px). */
export async function photoToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/** Yüz ifadesine en yakın memeyi seçer ve onun efektini fotoğraftaki yüze göre oluşturur. */
export async function makeResult(photo: HTMLCanvasElement): Promise<Result> {
  const [detector, reader] = await loadModels();
  let found: ReturnType<typeof readFace> = null;
  try {
    found = reader ? readFace(reader, photo) : null;
  } catch {
    found = null;
  }
  const meme = pickMeme(photo, found?.expr ?? null);
  const { name, line, img } = meme;

  if (meme.cfg && found) {
    const cfg = meme.cfg;
    const { face } = found;
    return {
      before: photo,
      after: applyEffects(photo, face, cfg),
      name,
      line,
      img,
      faces: 1,
      frame: (pulse, phase, maxW) => {
        const k = Math.min(1, maxW / photo.width);
        return applyEffects(scaled(photo, maxW), scaleFace(face, k), cfg, pulse, phase);
      },
    };
  }
  if (meme.filter) {
    const { canvas, faces } = await filterCanvas(photo, meme.filter, detector);
    return {
      before: photo,
      after: canvas,
      name,
      line,
      img,
      faces,
      frame: (pulse, _phase, maxW) => {
        // elle çizilmiş filtre: orijinalin üstüne filtreli hali solarak karışır
        const c = scaled(photo, maxW);
        const ctx = c.getContext("2d")!;
        ctx.globalAlpha = pulse;
        ctx.drawImage(canvas, 0, 0, c.width, c.height);
        return c;
      },
    };
  }
  return { before: photo, after: photo, name, line, img, faces: 0, frame: () => photo };
}

// ─── İndirmeler ───

export const toBlob = (c: HTMLCanvasElement, type = "image/png", q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error("Görsel üretilemedi"))), type, q));

export function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function beforeAfterBlob(r: Result) {
  const c = document.createElement("canvas");
  c.width = r.before.width * 2;
  c.height = r.before.height;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(r.before, 0, 0);
  ctx.drawImage(r.after, r.before.width, 0);
  return toBlob(c);
}

// Efekt gücü 0.3 → 1 → 0.3 nabız gibi atan, döngüsel GIF
export function renderGif(r: Result, frames = 20, maxW = 440, ms = 60): Blob {
  const out: ImageData[] = [];
  for (let i = 0; i < frames; i++) {
    const t = i / frames;
    const pulse = 0.3 + 0.7 * (0.5 - 0.5 * Math.cos(2 * Math.PI * t));
    const c = r.frame(pulse, 2 * Math.PI * t, maxW);
    out.push(c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height));
  }
  return encodeGif(out, ms);
}
