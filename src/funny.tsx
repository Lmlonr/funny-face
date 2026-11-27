import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./funny.css";

// Funny Face – telefon sayfası: sadece giriş (karşılama → YES → kaynak seçimi → fotoğraf).
// Fotoğraf sunucuya gönderilir; meme eşleştirme ve efekt bilgisayarda (/showroom, /results) yapılır.

const MAX_SIDE = 1000;
const EMOJIS = "🤪 😜 🤡 🥸 😂 🙃 🤓 😹 🙀 🐸 🐵 🦄 👽 🤖 🥴 😝 🫠 😎 🤩 🐶 🐱 🍌 🎉 😱 🤯 🐹".split(" ");
const BUBBLE_COLORS = [
  ["#7C3AED", "#A855F7"],
  ["#EC4899", "#F472B6"],
  ["#F97316", "#FB923C"],
  ["#06B6D4", "#22D3EE"],
  ["#84CC16", "#A3E635"],
] as const;
const DODGE_LINES = ["nope 🏃", "too slow 😜", "can't touch this 💃", "lol no", "try harder 🙈", "missed me 🤭", "just press YES 🙄"];

type Stage = "start" | "choose" | "input" | "sent";
type Source = "cam" | "file";

// ─── Giriş ekranı süsü: emojili baloncuklar ortadan patlayıp arka plana saçılır, sonra hafifçe süzülür ───
function Splash() {
  const bubbles = useMemo(() => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const N = 34;
    const cols = 7;
    return Array.from({ length: N }, (_, i) => {
      const size = 46 + Math.random() * 58;
      const cx = ((i % cols) + Math.random()) / cols;
      const cy = (Math.floor(i / cols) + Math.random()) / Math.ceil(N / cols);
      const x = cx * (W - size);
      const y = cy * (H - size);
      const c = BUBBLE_COLORS[i % BUBBLE_COLORS.length]!;
      return {
        emoji: EMOJIS[i % EMOJIS.length]!,
        style: {
          left: x,
          top: y,
          width: size,
          height: size,
          fontSize: size * 0.55,
          "--fx": `${W / 2 - x - size / 2}px`,
          "--fy": `${H / 2 - y - size / 2}px`,
          "--rot": `${(Math.random() * 2 - 1) * 540}deg`,
          "--d": `${(Math.random() * 0.45).toFixed(2)}s`,
          "--c1": c[0],
          "--c2": c[1],
        } as CSSProperties,
        float: {
          "--fd": `${(3 + Math.random() * 4).toFixed(1)}s`,
          "--fdl": `${(Math.random() * 2).toFixed(1)}s`,
        } as CSSProperties,
      };
    });
  }, []);
  return (
    <div className="ff-bg">
      {bubbles.map((b, i) => (
        <div key={i} className="ff-bubble" style={b.style}>
          <span style={b.float}>{b.emoji}</span>
        </div>
      ))}
    </div>
  );
}

function Welcome() {
  return (
    <div className="ff-welcome">
      <div className="ff-w-small">Welcome to</div>
      <div className="ff-w-big">
        {[..."FUNNY FACE"].map((ch, i) => (
          <i key={i} style={{ "--i": i } as CSSProperties}>
            {ch === " " ? " " : ch}
          </i>
        ))}
        <span className="ff-w-emoji">🤪</span>
      </div>
      <div className="ff-q">
        <span className="ff-q-old">Are you ready?</span>
        <span className="ff-q-new">
          Are you <b>mentally prepared</b> to become a meme? 🤡
        </span>
      </div>
    </div>
  );
}

// NO düğmesi: imleç yaklaşınca / dokunulunca ekranda rastgele bir yere kaçar, tıklama hiç tamamlanmaz
function NoButton({ onTry }: { onTry: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<CSSProperties | null>(null);
  const [label, setLabel] = useState("No 🙄");

  function flee() {
    const r = ref.current!.getBoundingClientRect();
    const pad = 24;
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 20; tries++) {
      x = pad + Math.random() * (window.innerWidth - r.width - 2 * pad);
      y = pad + Math.random() * (window.innerHeight - r.height - 2 * pad);
      if (Math.hypot(x - r.left, y - r.top) >= 220) break; // imleçten uzak bir nokta seç
    }
    setPos({
      position: "fixed",
      left: x,
      top: y,
      width: r.width,
      zIndex: 9999,
      transform: `rotate(${Math.round(Math.random() * 40 - 20)}deg)`,
    });
    setLabel(DODGE_LINES[Math.floor(Math.random() * DODGE_LINES.length)]!);
  }

  return (
    <div className="ff-no-slot">
      <button
        ref={ref}
        className="ff-btn ff-dodge"
        style={pos ?? undefined}
        onPointerEnter={flee}
        onPointerDown={e => {
          e.preventDefault();
          flee();
        }}
        onTouchStart={flee}
        onFocus={flee}
        onClick={e => {
          e.preventDefault();
          onTry();
          flee();
        }}
      >
        {label}
      </button>
    </div>
  );
}

// ─── Fotoğraf girişi ───

function CameraInput({ onPhoto }: { onPhoto: (c: HTMLCanvasElement) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const video = videoRef.current!;
    let stream: MediaStream | undefined;
    let stopped = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(window.isSecureContext ? "browser does not support the camera" : "page is not secure (open it over https)");
      }
      setStatus("Opening camera…");
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, // fazla büyük görüntü telefonu yavaşlatır
        audio: false,
      });
      if (stopped) return;
      video.srcObject = stream;
      await video.play();
      // Görüntü boyutu gelene kadar "hazır" sayma (boş/1x1 fotoğraf gitmesin)
      for (let i = 0; i < 50 && !video.videoWidth && !stopped; i++) await new Promise(r => setTimeout(r, 100));
      setStatus("");
      setReady(true);
    })().catch(err => setStatus(`Error: ${err?.name ?? ""} ${err?.message ?? err}`));
    return () => {
      stopped = true;
      stream?.getTracks().forEach(t => t.stop());
    };
  }, []);

  function snap() {
    const video = videoRef.current!;
    if (!video.videoWidth || !video.videoHeight) {
      setStatus("Camera is not ready yet, wait a second and try again");
      return;
    }
    const s =Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(video.videoWidth * s);
    c.height = Math.round(video.videoHeight * s);
    const ctx = c.getContext("2d")!;
    ctx.translate(c.width, 0); // ekranda ayna görüntüsü var; fotoğraf da aynı görünsün
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, c.width, c.height);
    onPhoto(c);
  }

  return (
    <div className="ff-cam">
      <video ref={videoRef} playsInline muted />
      {status && <div className="muted">{status}</div>}
      <button className="shutter" onClick={snap} disabled={!ready} aria-label="Take a photo" />
    </div>
  );
}

function FileInput({ onPhoto }: { onPhoto: (c: HTMLCanvasElement) => void }) {
  async function pick(file: File | undefined) {
    if (!file) return;
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    onPhoto(c);
  }
  return (
    <label className="ff-btn ff-file">
      Upload a portrait
      <input type="file" accept="image/png,image/jpeg,image/webp,image/bmp" onChange={e => pick(e.target.files?.[0])} hidden />
    </label>
  );
}

function App() {
  const [stage, setStage] = useState<Stage>("start");
  const [src, setSrc] = useState<Source>("cam");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [toast, setToast] = useState("");

  function nicetry() {
    setToast("Nice try. There is only YES. 😏");
    setTimeout(() => setToast(""), 1800);
  }

  // Fotoğraf sunucuya gönderilir; sonucu bilgisayar ekranında görürsün
  async function send(photo: HTMLCanvasElement) {
    setBusy(true);
    setNote("");
    const blob = await new Promise<Blob | null>(r => photo.toBlob(r, "image/jpeg", 0.8));
    let res: Response | null = null;
    let why = "";
    if (!blob) why = "photo is empty (camera not ready?)";
    else {
      try {
        res = await fetch("/api/photo", { method: "POST", body: blob, signal: AbortSignal.timeout(20000) });
        if (!res.ok && res.status !== 409) why = `server said ${res.status}`;
      } catch (e) {
        why = e instanceof Error && e.name === "TimeoutError" ? "timed out (slow connection)" : "no connection";
      }
    }
    setBusy(false);
    if (res?.ok) setStage("sent");
    else setNote(res?.status === 409 ? "Photo limit reached" : `Could not send: ${why}. Try again`);
  }

  return (
    <>
      {/* Kamera açıkken arkadaki animasyonlu baloncuklar telefonu yavaşlatır: sadece o ekranda kaldırılır */}
      {stage !== "input" && <Splash />}
      <div className="ff">
        {stage === "start" && (
          <div className="ff-card">
            <Welcome />
            <div className="ff-row">
              <button className="ff-btn ff-yes" onClick={() => (location.href = "/camera")}>
                YES! 😎
              </button>
              <NoButton onTry={nicetry} />
            </div>
          </div>
        )}
        {stage === "choose" && (
          <div className="ff-card">
            <div className="ff-choose-title">Where should the photo come from?</div>
            <div className="ff-row">
              <button
                className="ff-btn"
                onClick={() => {
                  setSrc("cam");
                  setStage("input");
                }}
              >
                📷 Camera
              </button>
              <button
                className="ff-btn"
                onClick={() => {
                  setSrc("file");
                  setStage("input");
                }}
              >
                📁 File
              </button>
            </div>
            <button className="ff-btn ff-link" onClick={() => setStage("start")}>
              ← Back
            </button>
          </div>
        )}
        {stage === "input" && (
          <div className="ff-card">
            <div className="ff-row ff-head">
              <div className="ff-choose-title">{src === "cam" ? "📷 Camera" : "📁 File"}</div>
              <button className="ff-btn" onClick={() => setStage("choose")}>
                ↩ Change source
              </button>
            </div>
            {busy ? (
              <div className="muted">Sending…</div>
            ) : src === "cam" ? (
              <CameraInput onPhoto={send} />
            ) : (
              <FileInput onPhoto={send} />
            )}
            {note && <div className="muted">{note}</div>}
          </div>
        )}
        {stage === "sent" && (
          <div className="ff-card">
            <div className="ff-choose-title">Sent ✓ Look at the big screen 🎉</div>
            <div className="ff-row">
              <button className="ff-btn" onClick={() => setStage("input")}>
                📷 One more
              </button>
              <button className="ff-btn" onClick={() => setStage("start")}>
                🏠 Home
              </button>
            </div>
          </div>
        )}
      </div>
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
