// Küçük GIF kodlayıcı (bağımlılık yok): medyan-kesim paleti + LZW. Kareler aynı boyutta olmalı.

/** Tüm karelerden 256 renkli ortak palet (RGB, 768 bayt) ve renk → indeks eşlemesi üretir. */
function buildPalette(frames: ImageData[]) {
  const hist = new Uint32Array(32768); // 5-5-5 bit renk histogramı
  for (const f of frames) {
    const d = f.data;
    for (let i = 0; i < d.length; i += 16) hist[((d[i]! >> 3) << 10) | ((d[i + 1]! >> 3) << 5) | (d[i + 2]! >> 3)]!++;
  }
  const chan = (c: number, ch: number) => (ch === 0 ? c >> 10 : ch === 1 ? (c >> 5) & 31 : c & 31);
  let boxes: number[][] = [[]];
  for (let c = 0; c < 32768; c++) if (hist[c]) boxes[0]!.push(c);
  if (boxes[0]!.length === 0) boxes = [[0]];

  while (boxes.length < 256) {
    // en çok piksel içeren ve bölünebilen kutu
    let bi = -1;
    let best = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      let n = 0;
      for (const c of b) n += hist[c]!;
      if (n > best) {
        best = n;
        bi = i;
      }
    });
    if (bi < 0) break;
    const box = boxes[bi]!;
    // en geniş kanal boyunca ortancadan böl
    let ch = 0;
    let widest = -1;
    for (let k = 0; k < 3; k++) {
      let lo = 31;
      let hi = 0;
      for (const c of box) {
        const v = chan(c, k);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      if (hi - lo > widest) {
        widest = hi - lo;
        ch = k;
      }
    }
    box.sort((a, b) => chan(a, ch) - chan(b, ch));
    let total = 0;
    for (const c of box) total += hist[c]!;
    let acc = 0;
    let cut = 1;
    for (let i = 0; i < box.length - 1; i++) {
      acc += hist[box[i]!]!;
      cut = i + 1;
      if (acc >= total / 2) break;
    }
    boxes.splice(bi, 1, box.slice(0, cut), box.slice(cut));
  }

  const palette = new Uint8Array(768);
  boxes.forEach((b, i) => {
    let r = 0;
    let g = 0;
    let bl = 0;
    let n = 0;
    for (const c of b) {
      const w = hist[c] || 1;
      r += (c >> 10) * w;
      g += ((c >> 5) & 31) * w;
      bl += (c & 31) * w;
      n += w;
    }
    palette[i * 3] = Math.min(255, Math.round((r / n) * 8 + 4));
    palette[i * 3 + 1] = Math.min(255, Math.round((g / n) * 8 + 4));
    palette[i * 3 + 2] = Math.min(255, Math.round((bl / n) * 8 + 4));
  });

  const count = boxes.length;
  const lookup = new Int16Array(32768).fill(-1);
  const nearest = (key: number) => {
    let hit = lookup[key]!;
    if (hit >= 0) return hit;
    const r = ((key >> 10) << 3) + 4;
    const g = (((key >> 5) & 31) << 3) + 4;
    const b = ((key & 31) << 3) + 4;
    let bd = Infinity;
    for (let i = 0; i < count; i++) {
      const dr = palette[i * 3]! - r;
      const dg = palette[i * 3 + 1]! - g;
      const db = palette[i * 3 + 2]! - b;
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bd) {
        bd = dist;
        hit = i;
      }
    }
    return (lookup[key] = hit);
  };
  return { palette, nearest };
}

/** GIF'in LZW sıkıştırması (en küçük kod boyutu 8). */
function lzw(pixels: Uint8Array): number[] {
  const MIN = 8;
  const clear = 1 << MIN;
  const eoi = clear + 1;
  const bytes: number[] = [];
  let codeSize = MIN + 1;
  let maxcode = (1 << codeSize) - 1;
  let next = eoi + 1;
  let cur = 0;
  let bits = 0;
  let dict = new Map<number, number>();

  const emit = (code: number) => {
    cur |= code << bits;
    bits += codeSize;
    while (bits >= 8) {
      bytes.push(cur & 255);
      cur >>>= 8;
      bits -= 8;
    }
    if (next > maxcode && codeSize < 12) {
      codeSize++;
      maxcode = (1 << codeSize) - 1;
    }
  };
  const reset = () => {
    dict = new Map();
    codeSize = MIN + 1;
    maxcode = (1 << codeSize) - 1;
    next = eoi + 1;
  };

  emit(clear);
  let prefix = pixels[0]!;
  for (let i = 1; i < pixels.length; i++) {
    const k = pixels[i]!;
    const key = (prefix << 8) | k;
    const hit = dict.get(key);
    if (hit !== undefined) {
      prefix = hit;
      continue;
    }
    emit(prefix);
    if (next < 4096) dict.set(key, next++);
    else {
      emit(clear);
      reset();
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (bits > 0) bytes.push(cur & 255);
  return bytes;
}

/** Kareleri döngüsel animasyonlu GIF'e çevirir. */
export function encodeGif(frames: ImageData[], delayMs: number): Blob {
  const { width: w, height: h } = frames[0]!;
  const { palette, nearest } = buildPalette(frames);
  const out: number[] = [];
  const u16 = (n: number) => out.push(n & 255, (n >> 8) & 255);
  const text = (s: string) => {
    for (const ch of s) out.push(ch.charCodeAt(0));
  };

  text("GIF89a");
  u16(w);
  u16(h);
  out.push(0xf7, 0, 0); // genel renk tablosu, 256 renk
  for (let i = 0; i < 768; i++) out.push(palette[i]!);
  out.push(0x21, 0xff, 11);
  text("NETSCAPE2.0");
  out.push(3, 1, 0, 0, 0); // sonsuz döngü

  for (const f of frames) {
    out.push(0x21, 0xf9, 4, 0x08, 0, 0, 0, 0); // kare kontrolü (disposal 2); gecikme aşağıda yazılır
    const g = out.length - 4; // gecikmenin yeri
    out[g] = Math.round(delayMs / 10) & 255;
    out[g + 1] = (Math.round(delayMs / 10) >> 8) & 255;
    out.push(0x2c);
    u16(0);
    u16(0);
    u16(w);
    u16(h);
    out.push(0);
    const px = new Uint8Array(w * h);
    const d = f.data;
    for (let i = 0, j = 0; j < px.length; i += 4, j++) {
      px[j] = nearest(((d[i]! >> 3) << 10) | ((d[i + 1]! >> 3) << 5) | (d[i + 2]! >> 3));
    }
    out.push(8);
    const data = lzw(px);
    for (let i = 0; i < data.length; i += 255) {
      const n = Math.min(255, data.length - i);
      out.push(n);
      for (let j = 0; j < n; j++) out.push(data[i + j]!);
    }
    out.push(0);
  }
  out.push(0x3b);
  return new Blob([new Uint8Array(out)], { type: "image/gif" });
}
