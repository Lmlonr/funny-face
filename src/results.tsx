import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { beforeAfterBlob, makeResult, photoToCanvas, renderGif, save, toBlob, type Result } from "./result";
import "./index.css";

// Bilgisayar sayfası: telefondan gelen her fotoğraf için en yakın meme otomatik seçilir, efekti uygulanır.
// Sonuç burada gösterilir; PNG, önce/sonra PNG ve GIF indirilebilir.

function Card({ id, r }: { id: number; r: Result | null | undefined }) {
  const url = useMemo(() => r?.after.toDataURL("image/jpeg", 0.9), [r]);
  const [gif, setGif] = useState<{ blob: Blob; url: string } | null>(null);
  const [making, setMaking] = useState(false);
  useEffect(() => () => void (gif && URL.revokeObjectURL(gif.url)), [gif]);

  // Kart görününce fotoğraf + meme birleşir, efektli fotoğraf çıkar (gösterideki jenerikle aynı animasyon)
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) {
        el.classList.add("play");
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [r]);

  if (r === undefined) return <div className="ff-card muted">#{id} – finding the meme…</div>;
  if (r === null || r.faces === 0) return <div className="ff-card muted">#{id} – no face found</div>;

  async function makeGif() {
    setMaking(true);
    await new Promise(res => setTimeout(res, 30)); // "Making GIF…" yazısı görünsün
    const blob = renderGif(r!);
    setGif({ blob, url: URL.createObjectURL(blob) });
    setMaking(false);
  }

  return (
    <div className="ff-card">
      <div className="credit" ref={ref}>
        <div className="merge">
          <img className="orig" src={`/photos/${id}`} alt="" />
          <img className="meme" src={r.img} alt="" onError={e => (e.currentTarget.style.display = "none")} />
          <img className="result" src={url} alt={`#${id}`} />
        </div>
        <div className="who">{r.name}</div>
      </div>
      <div className="muted">{r.line}</div>
      <div className="ff-actions">
        <button className="ff-btn" onClick={async () => save(await toBlob(r.after), `funny_face_${id}.png`)}>
          💾 Download result (PNG)
        </button>
        <button className="ff-btn" onClick={async () => save(await beforeAfterBlob(r), `funny_face_${id}_before_after.png`)}>
          ↔️ Before/After (PNG)
        </button>
        <button className="ff-btn" onClick={makeGif} disabled={making}>
          {making ? "Making GIF…" : "🎞️ Make animated GIF"}
        </button>
      </div>
      {gif && (
        <div className="ff-gif">
          <img src={gif.url} alt="Animated funny face" />
          <button className="ff-btn" onClick={() => save(gif.blob, `funny_face_${id}.gif`)}>
            💾 Download GIF
          </button>
        </div>
      )}
    </div>
  );
}

function Results() {
  const [ids, setIds] = useState<number[]>([]);
  const [res, setRes] = useState<Record<number, Result | null>>({});
  const seen = useRef(new Set<number>());
  const chain = useRef<Promise<void>>(Promise.resolve());

  // Yeni fotoğrafları yokla
  useEffect(() => {
    const load = () =>
      fetch("/api/photos")
        .then(r => r.json())
        .then(d => setIds(d.ids))
        .catch(() => {});
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, []);

  // Yeni gelenleri sırayla işle: meme seç → efekti uygula
  useEffect(() => {
    for (const id of ids) {
      if (seen.current.has(id)) continue;
      seen.current.add(id);
      chain.current = chain.current.then(async () => {
        try {
          const blob = await (await fetch(`/photos/${id}`)).blob();
          const r = await makeResult(await photoToCanvas(blob));
          setRes(s => ({ ...s, [id]: r }));
        } catch (e) {
          console.error(`#${id} işlenemedi`, e);
          setRes(s => ({ ...s, [id]: null }));
        }
      });
    }
  }, [ids]);

  const shown = [...ids].sort((a, b) => b - a); // en yeni üstte
  return (
    <div className="ff ff-results">
      {shown.length === 0 && <div className="waiting">Waiting for photos…</div>}
      {shown.map(id => (
        <Card key={id} id={id} r={res[id]} />
      ))}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Results />);
