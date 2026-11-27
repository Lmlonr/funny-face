import { applyEffects } from "./effects";
import { createExpressionReader, readFace } from "./filter";
import { features, MEMES, pickMeme } from "./memes";
import { photoToCanvas } from "./result";

const q = new URLSearchParams(location.search);
const id = q.get("id") ?? "1";
(async () => {
  const root = document.getElementById("root")!;
  const photo = await photoToCanvas(await (await fetch(`/photos/${id}`)).blob());
  const reader = await createExpressionReader();
  const found = readFace(reader, photo);
  const info = document.createElement("div");
  info.style.padding = "6px";
  if (!found?.expr) info.textContent = "NO FACE";
  else {
    const f = features(found.expr!);
    info.textContent = Object.entries(f).map(([k, v]) => `${k}:${v.toFixed(2)}`).join(" ") + " → " + pickMeme(photo, found.expr!).id;
  }
  root.appendChild(info);
  const grid = document.createElement("div");
  grid.style.cssText = "display:grid;grid-template-columns:repeat(5,1fr);gap:4px;padding:4px";
  root.appendChild(grid);
  const tl = (s: string) => (document.title = s);
  if (found) for (const m of MEMES) {
    if (!m.cfg) continue;
    const cell = document.createElement("div");
    const out = applyEffects(photo, found.face, m.cfg);
    out.style.width = "100%";
    cell.append(m.id, out);
    grid.appendChild(cell);
  }
  document.title = "done";
})().catch(e => { document.getElementById("root")!.textContent = "ERR " + (e?.stack ?? e); });
