import type { CSSProperties, ReactNode } from "react"
import {
  AbsoluteFill,
  Audio,
  Easing,
  Freeze,
  Img,
  interpolate,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
} from "remotion"
import scenesJson from "../scenes.json"
import data from "./data.json"

export const FPS = 30
const W = 1920
const H = 1080
export const LEAD = 9 // frames before each line starts
const TAIL = 15 // frames after it ends
const MOVE = 16 // frames the camera takes to move

export const C = {
  bg: "#f2f2ee",
  paper2: "#f7f7f4",
  card: "#ffffff",
  ink: "#0b1f33",
  text: "#0b1f33",
  muted: "#4a5868",
  dim: "#8a949e",
  rule: "#c9ccc6",
  line: "#c9ccc6",
  brand: "#e4501c",
  brandText: "#b83a0e",
  good: "#1f6b4a",
}

// ---------- data -------------------------------------------------------------------------------

type Scene = { id: string; kind: "card" | "rec"; say: string; voSeconds: number }
type Word = { text: string; start: number; end: number }
type Mark = { id: string; t: number; until: number; x: number; y: number; w: number; h: number }
type Clip = { seconds: number; labels: { t: number; text: string }[]; marks: Mark[] }

const scenes = scenesJson as Scene[]

// Word timings and recording marks, gathered by scripts/data.mjs (Remotion has no file system at render time).
const words = data.words as Record<string, Word[]>
const clips = data.clips as Record<string, Clip>

/** The recordings each scene is cut from, in order. */
const PARTS: Record<string, string[]> = {
  board: ["board"],
  relay: ["relay"],
  pass: ["pass"],
  gasless: ["gasless"],
  invoice: ["invoice"],
  desk: ["desk"],
}

export const sceneFrames = (s: Scene) => Math.ceil(s.voSeconds * FPS) + LEAD + TAIL
export const totalFrames = scenes.reduce((n, s) => n + sceneFrames(s), 0)

export const font: CSSProperties = { fontFamily: "Instrument, ui-sans-serif, system-ui", color: C.text }
export const mono: CSSProperties = { fontFamily: "'Plex Mono', ui-monospace, monospace" }
export const disp: CSSProperties = { fontFamily: "Shoulders, Impact, sans-serif", fontWeight: 900, textTransform: "uppercase", lineHeight: 0.9 }
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const
const ease = Easing.bezier(0.33, 0, 0.15, 1)

/** Seconds into the voiceover at which `word` is said (its n-th occurrence). */
function wordAt(id: string, word: string, nth = 0) {
  const hits = (words[id] ?? []).filter((w) => w.text.toLowerCase().replace(/[^a-z0-9#]/g, "") === word.toLowerCase())
  return hits[nth]?.start ?? 0
}
export const voFrame = (seconds: number) => LEAD + Math.round(seconds * FPS)

// ---------- camera -----------------------------------------------------------------------------

export type Cam = { s: number; x: number; y: number } // scale and top-left of the view, in page pixels
const FULL: Cam = { s: 1, x: 0, y: 0 }

function camFor(m: Mark, base: Cam = FULL): Cam {
  const pad = 1.22
  const s = Math.max(base.s, Math.min(2.3, W / (m.w * pad), H / (m.h * pad)))
  const vw = W / s
  const vh = H / s
  const x = Math.min(Math.max(m.x + m.w / 2 - vw / 2, 0), W - vw)
  const y = Math.min(Math.max(m.y + m.h / 2 - vh / 2 - 40 / s, 0), H - vh)
  return { s, x, y }
}

/** Keyframes (in clip frames): ease into each mark, hold it, and back out unless the next one follows closely. */
function camAt(marks: Mark[], f: number, rate: number, base: Cam = FULL): { cam: Cam; active?: Mark; settle: number } {
  const keys: [number, Cam][] = [[0, base]]
  marks.forEach((m, i) => {
    const a = Math.round((m.t * FPS) / rate)
    const b = Math.round((m.until * FPS) / rate)
    const next = marks[i + 1]
    keys.push([a, keys.at(-1)![1]], [a + MOVE, camFor(m, base)], [b, camFor(m, base)])
    if (!next || (next.t * FPS) / rate - b > MOVE) keys.push([b + MOVE, base])
  })
  let cam = keys.at(-1)![1]
  for (let i = 0; i < keys.length - 1; i++) {
    const [fa, ca] = keys[i]
    const [fb, cb] = keys[i + 1]
    if (f >= fa && f <= fb) {
      const t = fb === fa ? 1 : ease((f - fa) / (fb - fa))
      cam = { s: ca.s + (cb.s - ca.s) * t, x: ca.x + (cb.x - ca.x) * t, y: ca.y + (cb.y - ca.y) * t }
      break
    }
    if (f < fa) {
      cam = ca
      break
    }
  }
  const active = marks.find((m) => f >= (m.t * FPS) / rate + MOVE * 0.6 && f < (m.until * FPS) / rate)
  const settle = active ? interpolate(f, [(active.t * FPS) / rate + MOVE * 0.6, (active.t * FPS) / rate + MOVE * 1.4], [0, 1], clamp) : 0
  return { cam, active, settle }
}

// ---------- pieces -----------------------------------------------------------------------------

export function Fonts() {
  return (
    <style>{`
      @font-face { font-family: Shoulders; src: url(${staticFile("fonts/shoulders.woff2")}) format("woff2"); font-weight: 100 900; }
      @font-face { font-family: Instrument; src: url(${staticFile("fonts/instrument.woff2")}) format("woff2"); font-weight: 400 700; }
      @font-face { font-family: "Plex Mono"; src: url(${staticFile("fonts/plex-mono-400.woff2")}) format("woff2"); font-weight: 400; }
      @font-face { font-family: "Plex Mono"; src: url(${staticFile("fonts/plex-mono-500.woff2")}) format("woff2"); font-weight: 500; }
    `}</style>
  )
}

/** One recording with its camera moves and callouts. Long recordings play a little faster; short ones hold their last frame. */
export function ClipView({ name, frames, rate: fixedRate, base }: { name: string; frames: number; rate?: number; base?: Cam }) {
  const f = useCurrentFrame()
  const clip = clips[name]
  const natural = Math.round(clip.seconds * FPS)
  const rate = fixedRate ?? Math.min(1.5, Math.max(1, natural / frames))
  const playFrames = Math.floor(natural / rate)
  const { cam, active, settle } = camAt(clip.marks, f, rate, base)
  const drift = interpolate(f, [0, frames], [1, 1.02])
  const video = <OffthreadVideo src={staticFile(`rec/${name}.mp4`)} playbackRate={rate} muted style={{ width: W, height: H }} />
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: C.bg }}>
      <div style={{ position: "absolute", width: W, height: H, transformOrigin: "0 0", transform: `scale(${cam.s * drift}) translate(${-cam.x}px, ${-cam.y}px)` }}>
        {f < playFrames ? video : <Freeze frame={playFrames - 2}>{video}</Freeze>}
        {active && (
          <div
            style={{
              position: "absolute",
              left: active.x - 10,
              top: active.y - 10,
              width: active.w + 20,
              height: active.h + 20,
              border: `${4 / cam.s}px solid ${C.brand}`,
              boxShadow: `${8 / cam.s}px ${8 / cam.s}px 0 rgba(11,31,51,0.12)`,
              opacity: settle,
              transform: `scale(${0.985 + 0.015 * settle})`,
            }}
          />
        )}
      </div>
    </AbsoluteFill>
  )
}

/** A scene cut from several recordings: each gets a share of the time by its length. */
function RecScene({ id, frames }: { id: string; frames: number }) {
  const parts = PARTS[id]
  const naturals = parts.map((p) => clips[p].seconds * FPS)
  const total = naturals.reduce((a, b) => a + b, 0)
  let at = 0
  return (
    <>
      {parts.map((p, i) => {
        const len = i === parts.length - 1 ? frames - at : Math.round((naturals[i] / total) * frames)
        const from = at
        at += len
        return (
          <Sequence key={p} from={from} durationInFrames={len}>
            <Cut frames={len}><ClipView name={p} frames={len} /></Cut>
            <SourceChip text={clips[p].labels[0]?.text ?? ""} />
          </Sequence>
        )
      })}
    </>
  )
}

/** A quick cross-dissolve at each cut. */
export function Cut({ frames, children }: { frames: number; children: ReactNode }) {
  const f = useCurrentFrame()
  const o = interpolate(f, [0, 6, frames - 4, frames], [0, 1, 1, 0.6], clamp)
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>
}

export function SourceChip({ text }: { text: string }) {
  const f = useCurrentFrame()
  const o = interpolate(f, [4, 14], [0, 1], clamp)
  return (
    <div style={{ ...mono, position: "absolute", bottom: 24, left: 36, opacity: o, padding: "8px 14px", background: C.ink, color: "#fff", fontSize: 17, textTransform: "uppercase", display: "flex", alignItems: "center", gap: 10 }}>
      <span style={{ width: 9, height: 9, borderRadius: 99, background: C.brand }} />
      {text}
    </div>
  )
}

/** Karaoke captions from the voice's word timings: phrases of a few words, the spoken one lit. */
export function Captions({ id }: { id: string }) {
  const f = useCurrentFrame()
  const t = (f - LEAD) / FPS
  const list = words[id] ?? []
  const phrases: Word[][] = []
  list.forEach((w, i) => {
    const prev = list[i - 1]
    const cur = phrases.at(-1)
    if (!cur || cur.length >= 7 || (prev && w.start - prev.end > 0.28)) phrases.push([w])
    else cur.push(w)
  })
  const phrase = phrases.find((p, i) => t >= p[0].start - 0.05 && t < (phrases[i + 1]?.[0].start ?? p.at(-1)!.end + 0.6) - 0.05)
  if (!phrase) return null
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 92, display: "flex", justifyContent: "center" }}>
      <div style={{ ...font, fontSize: 44, fontWeight: 600, lineHeight: 1.25, padding: "14px 30px", background: C.ink, color: "#fff", maxWidth: 1560, textAlign: "center", letterSpacing: -0.2 }}>
        {phrase.map((w, i) => {
          const said = t >= w.start
          const now = said && t < w.end + 0.05
          return (
            <span key={i} style={{ color: now ? "#ff8a5c" : said ? "#ffffff" : "#8796a8", transition: "none" }}>
              {w.text}
              {i < phrase.length - 1 ? " " : ""}
            </span>
          )
        })}
      </div>
    </div>
  )
}

/** Paper with a faint chart grid, like a harbour notice board. */
export function Backdrop() {
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(${C.rule}55 1px, transparent 1px), linear-gradient(90deg, ${C.rule}55 1px, transparent 1px)`, backgroundSize: "96px 96px", maskImage: "linear-gradient(180deg, black 0%, transparent 85%)" }} />
    </AbsoluteFill>
  )
}

/** Words appear as they're spoken, big. */
export function SpokenText({ id, from, to, style }: { id: string; from: number; to: number; style?: CSSProperties }) {
  const f = useCurrentFrame()
  const list = (words[id] ?? []).slice(from, to)
  return (
    <div style={{ ...font, display: "flex", flexWrap: "wrap", gap: "0 0.28em", ...style }}>
      {list.map((w, i) => {
        const at = voFrame(w.start)
        const o = interpolate(f, [at - 2, at + 6], [0, 1], clamp)
        const y = interpolate(f, [at - 2, at + 8], [18, 0], { ...clamp, easing: Easing.out(Easing.cubic) })
        return <span key={i} style={{ opacity: o, transform: `translateY(${y}px)`, display: "inline-block" }}>{w.text}</span>
      })}
    </div>
  )
}

// ---------- Lifeboat cards ----------------------------------------------------------------------

const RING = 2 * Math.PI * 14

/** The Lifeboat mark: `lit` (0–4, fractional ok) of its four orange segments are lit. */
export function Buoy({ size, lit = 4, spin = 0 }: { size: number; lit?: number; spin?: number }) {
  const seg = RING / 8
  const whole = Math.floor(lit)
  const part = lit - whole
  const dashes = [...Array.from({ length: whole }, () => `${seg} ${seg}`), part > 0 ? `${seg * part} ${seg * (2 - part)}` : "", `0 ${RING}`].filter(Boolean).join(" ")
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ transform: `rotate(${spin}deg)`, display: "block" }}>
      <circle cx="20" cy="20" r="14" fill="none" stroke={C.ink} strokeWidth="10.5" />
      <circle cx="20" cy="20" r="14" fill="none" stroke="#fff" strokeWidth="7.5" />
      <circle cx="20" cy="20" r="14" fill="none" stroke="#e6e7e2" strokeWidth="7.5" strokeDasharray={`${seg} ${seg}`} transform="rotate(-22.5 20 20)" />
      {lit > 0 && <circle cx="20" cy="20" r="14" fill="none" stroke={C.brand} strokeWidth="7.5" strokeDasharray={dashes} transform="rotate(-112.5 20 20)" />}
    </svg>
  )
}

const rise = (f: number, at: number) => ({
  opacity: interpolate(f, [at, at + 10], [0, 1], clamp),
  transform: `translateY(${interpolate(f, [at, at + 12], [24, 0], { ...clamp, easing: Easing.out(Easing.cubic) })}px)`,
})

/** A row on a departures board that flips to its status when the voice reaches `word`. */
function BoardRow({ f, at, left, right }: { f: number; at: number; left: string; right: string }) {
  const flip = interpolate(f, [at, at + 8], [0, 1], clamp)
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr auto", alignItems: "baseline", padding: "18px 0", borderBottom: `2px solid ${C.ink}`, opacity: interpolate(f, [at - 6, at], [0.25, 1], clamp) }}>
      <span style={{ ...disp, fontSize: 58, fontWeight: 800 }}>{left}</span>
      <span style={{ ...mono, fontSize: 30, fontWeight: 500, color: "#fff", background: C.brand, padding: "6px 14px", transform: `scaleY(${flip})`, transformOrigin: "50% 50%" }}>{right}</span>
    </div>
  )
}

function HookCard() {
  const f = useCurrentFrame()
  const split = (words.hook ?? []).findIndex((w) => w.text === "Exchanges")
  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{ padding: "0 160px", flexDirection: "row", alignItems: "center", gap: 90 }}>
        <div style={{ flex: "1 1 0", display: "flex", flexDirection: "column", gap: 34 }}>
          <span style={{ ...mono, fontSize: 26, color: C.muted, ...rise(f, 2) }}>Q-DAY</span>
          <SpokenText id="hook" from={0} to={split} style={{ ...disp, fontSize: 92, lineHeight: 0.98, gap: "0 0.22em" }} />
        </div>
        <div style={{ flex: "0 0 640px", ...font }}>
          <div style={{ ...mono, fontSize: 22, color: C.muted, borderBottom: `4px solid ${C.ink}`, paddingBottom: 10, display: "flex", justifyContent: "space-between", opacity: interpolate(f, [voFrame(wordAt("hook", "exchanges")) - 12, voFrame(wordAt("hook", "exchanges")) - 2], [0, 1], clamp) }}>
            <span>WAY OUT</span>
            <span>STATUS</span>
          </div>
          <BoardRow f={f} at={voFrame(wordAt("hook", "exchanges"))} left="Exchanges" right="HALTED" />
          <BoardRow f={f} at={voFrame(wordAt("hook", "bridges"))} left="Bridges" right="SAME KEYS" />
          <BoardRow f={f} at={voFrame(wordAt("hook", "multisigs")) + 20} left="Lifeboat" right="BOARDING" />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

function TitleCard() {
  const f = useCurrentFrame()
  const pop = spring({ frame: f, fps: FPS, config: { damping: 13, stiffness: 110 } })
  const stamps: [string, string][] = [["desk", "No desk"], ["bridge", "No bridge"], ["oracle", "No oracle"]]
  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{ padding: "0 180px", justifyContent: "center", gap: 40, ...font }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <div style={{ transform: `scale(${pop})` }}>
            <Buoy size={190} spin={(1 - pop) * -140} />
          </div>
          <span style={{ ...disp, fontSize: 220, ...rise(f, 6) }}>Lifeboat</span>
        </div>
        <div style={{ fontSize: 54, fontWeight: 500, maxWidth: 1400, lineHeight: 1.2, ...rise(f, voFrame(wordAt("title", "sell")) - 4) }}>
          Sell bitcoin for <b>tUSD8</b> on <b>Aevum</b>, a post-quantum chain.
        </div>
        <div style={{ display: "flex", gap: 22 }}>
          {stamps.map(([w, label]) => {
            const at = voFrame(wordAt("title", w)) - 3
            const s = interpolate(f, [at, at + 6], [1.5, 1], { ...clamp, easing: Easing.out(Easing.back(2)) })
            return (
              <span key={w} style={{ ...disp, fontSize: 64, fontWeight: 800, padding: "12px 26px 6px", border: `5px solid ${C.brand}`, color: C.brandText, opacity: interpolate(f, [at, at + 3], [0, 1], clamp), transform: `scale(${s}) rotate(-3deg)` }}>{label}</span>
            )
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

// The settlement path, lit as the voice names each step.
const PROOF_STOPS: { word: string; chain: "Bitcoin" | "Aevum"; title: string; note: string }[] = [
  { word: "wallet", chain: "Bitcoin", title: "Pay the fare", note: "any wallet, one transaction" },
  { word: "block", chain: "Bitcoin", title: "Mined in a block", note: "the header commits to the tx" },
  { word: "verified", chain: "Aevum", title: "Header verified", note: "BtcRelay: work + chain link" },
  { word: "merkle", chain: "Aevum", title: "Merkle proof", note: "anyone may submit it" },
  { word: "releases", chain: "Aevum", title: "Landed", note: "tUSD8 + bond to the taker" },
]

function ProofCard() {
  const f = useCurrentFrame()
  const ats = PROOF_STOPS.map((s) => voFrame(wordAt("proof", s.word)))
  const lit = ats.filter((a) => f >= a).length
  const x0 = 200
  const x1 = 1720
  const step = (x1 - x0) / (PROOF_STOPS.length - 1)
  const travel = interpolate(f, [ats[0], ats[ats.length - 1]], [0, 1], { ...clamp, easing: ease })
  const nobody = voFrame(wordAt("proof", "nobody"))
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ ...disp, position: "absolute", left: 200, top: 130, fontSize: 120, ...rise(f, 2) }}>Settled by proof</div>
      <div style={{ position: "absolute", left: x0, top: 470, width: x1 - x0, height: 8, background: C.rule }} />
      <div style={{ position: "absolute", left: x0, top: 470, width: (x1 - x0) * travel, height: 8, background: C.ink }} />
      {PROOF_STOPS.map((s, i) => {
        const on = interpolate(f, [ats[i] - 3, ats[i] + 6], [0, 1], clamp)
        const btc = s.chain === "Bitcoin"
        return (
          <div key={s.title} style={{ position: "absolute", left: x0 + i * step - 150, top: 440, width: 300, display: "flex", flexDirection: "column", alignItems: "center", gap: 18, ...font }}>
            <div style={{ width: 68, height: 68, borderRadius: 99, background: on > 0.5 ? (btc ? C.brand : C.ink) : "#fff", border: `9px solid ${btc ? C.brand : C.ink}`, transform: `scale(${0.85 + 0.15 * on})` }} />
            <span style={{ ...mono, fontSize: 22, color: btc ? C.brandText : C.muted, opacity: 0.4 + 0.6 * on }}>{s.chain.toUpperCase()}</span>
            <span style={{ fontSize: 36, fontWeight: 600, textAlign: "center", opacity: 0.3 + 0.7 * on }}>{s.title}</span>
            <span style={{ fontSize: 25, color: C.muted, textAlign: "center", opacity: on }}>{s.note}</span>
          </div>
        )
      })}
      <div style={{ position: "absolute", right: 200, top: 120, display: "flex", alignItems: "center", gap: 24, ...rise(f, 8) }}>
        <span style={{ ...disp, fontSize: 64, fontWeight: 800 }}>{Math.max(0, lit - 1)} / 4</span>
        <Buoy size={150} lit={Math.max(0, lit - 1)} />
      </div>
      <div style={{ ...font, position: "absolute", left: 200, top: 760, fontSize: 46, fontWeight: 600, ...rise(f, nobody - 4) }}>
        Nobody holds the money in between.
      </div>
    </AbsoluteFill>
  )
}

function OutroCard() {
  const f = useCurrentFrame()
  const rows = [
    ["Source", "github.com/VuBui6667/lifeboat"],
    ["Contract", "Lifeboat 0x01c3…7954 · Aevum testnet"],
    ["Light client", "BtcRelay 0x7311…1feA · Bitcoin testnet4"],
    ["Invoices", "Invoices 0x82b5…7573 · Aevum testnet"],
    ["Agent", "Purser 0x57f1…ba99 · ERC-8004 #1868"],
  ]
  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{ padding: "0 180px", justifyContent: "center", gap: 46, ...font }}>
        <div style={{ display: "flex", alignItems: "center", gap: 30, ...rise(f, 0) }}>
          <Buoy size={130} spin={interpolate(f, [0, 240], [0, 25])} />
          <span style={{ ...disp, fontSize: 150 }}>Seats off Bitcoin.</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", rowGap: 0, maxWidth: 1450 }}>
          {rows.map(([k, v], i) => (
            <div key={k} style={{ display: "contents" }}>
              <span style={{ ...mono, fontSize: 28, color: C.muted, padding: "18px 0", borderTop: `2px solid ${C.ink}`, ...rise(f, 14 + i * 6) }}>{k.toUpperCase()}</span>
              <span style={{ ...mono, fontSize: 36, fontWeight: 500, padding: "14px 0", borderTop: `2px solid ${C.ink}`, ...rise(f, 14 + i * 6) }}>{v}</span>
            </div>
          ))}
        </div>
        <div style={{ ...mono, fontSize: 24, color: C.muted, ...rise(f, 40) }}>AEVUM BUILDER CHALLENGE #1 · UNAUDITED · TEST NETWORKS ONLY</div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

function SceneView({ scene }: { scene: Scene }) {
  const frames = sceneFrames(scene)
  const f = useCurrentFrame()
  const fade = interpolate(f, [0, 8, frames - 6, frames], [0, 1, 1, 0.85], clamp)
  const { id } = scene
  const body =
    id === "hook" ? <HookCard /> : id === "title" ? <TitleCard /> : id === "proof" ? <ProofCard /> : id === "outro" ? <OutroCard /> : <RecScene id={id} frames={frames} />
  const showCaptions = id !== "hook" && id !== "title" && id !== "outro"
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      {body}
      {showCaptions && <Captions id={id} />}
      <Sequence from={LEAD} layout="none"><Audio src={staticFile(`vo/${id}.wav`)} /></Sequence>
    </AbsoluteFill>
  )
}

export function Demo() {
  let at = 0
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Fonts />
      {scenes.map((s) => {
        const from = at
        at += sceneFrames(s)
        return (
          <Sequence key={s.id} from={from} durationInFrames={sceneFrames(s)}>
            <SceneView scene={s} />
          </Sequence>
        )
      })}
    </AbsoluteFill>
  )
}
