import "@fontsource-variable/bricolage-grotesque/index.css";
import React from "react";
import {
  AbsoluteFill, Audio, Easing, Img, Loop, OffthreadVideo, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig,
} from "remotion";
import type { TimedScene } from "../src/core/types";

export type ShortProps = {
  scenes: TimedScene[]; hook: string; accent: string; channel: string; music: string | null; musicVolume: number;
} & Record<string, unknown>;

const FPS = 30;
/** Sahneler arasında kısa bir nefes payı. */
export const sceneFrames = (s: TimedScene) => Math.ceil((s.duration + 0.18) * FPS);

const FONT = "'Bricolage Grotesque Variable', sans-serif";
const INK = "#0E1116";
const PAPER = "#F6F1E7";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const out = { ...clamp, easing: Easing.out(Easing.cubic) };
/** Platform düğmeleri sağda ve altta yer kaplar; yazılar bu alanın dışında kalır. */
const SAFE = { left: 80, right: 130 };

const usePop = (delay = 0, damping = 15) => {
  const f = useCurrentFrame();
  return spring({ frame: f - delay, fps: FPS, config: { damping, stiffness: 170, mass: 0.7 } });
};
const luminance = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
/** Uzun Türkçe kelimeler taşmasın diye punto, en uzun kelimeye ve toplam uzunluğa göre seçilir. */
const fit = (text: string, max: number, width: number) => {
  const longest = Math.max(1, ...text.split(/\s+/).map((w) => w.length));
  return Math.min(max, width / (longest * 0.6), max * Math.max(0.5, 1.25 - text.length / 90));
};

const Caption: React.FC<{ scene: TimedScene; accent: string; light: boolean }> = ({ scene, accent, light }) => {
  const t = useCurrentFrame() / FPS;
  const groups = React.useMemo(() => {
    const g: TimedScene["words"][] = [];
    let cur: TimedScene["words"] = [];
    for (const w of scene.words) {
      cur.push(w);
      const len = cur.map((x) => x.text).join(" ").length;
      if (cur.length >= 4 || len > 20 || (/[.!?]$/.test(w.text) && len > 3) || (/[,:;]$/.test(w.text) && cur.length >= 3)) { g.push(cur); cur = []; }
    }
    if (cur.length) g.push(cur);
    // Cümle sonunda tek başına kalan kelime ekranda yanıp sönmesin, öncekine katılır.
    for (let k = g.length - 1; k > 0; k--)
      if (g[k].length === 1 && !/[.!?]$/.test(g[k - 1].at(-1)!.text) && [...g[k - 1], ...g[k]].map((x) => x.text).join(" ").length <= 32) g.splice(k - 1, 2, [...g[k - 1], ...g[k]]);
    return g;
  }, [scene.words]);
  let i = 0;
  while (i < groups.length - 1 && t >= groups[i + 1][0].start - 0.04) i++;
  const group = groups[i];
  if (!group) return null;
  const pop = interpolate(t - group[0].start, [-0.04, 0.12], [0.92, 1], out);
  return (
    <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top: 1330, height: 210, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `scale(${pop})`, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "4px 18px", fontFamily: FONT, fontWeight: 800, fontSize: 72, lineHeight: 1.12, letterSpacing: "-0.02em" }}>
        {group.map((w, k) => {
          const on = t >= w.start - 0.03 && t < (group[k + 1]?.start ?? Infinity) - 0.03;
          return (
            <span key={k} style={light
              ? { color: on ? accent : luminance(accent) > 0.5 ? INK : "#fff", background: on ? (luminance(accent) > 0.5 ? INK : "#fff") : "transparent", borderRadius: 12, padding: "0 12px", margin: "0 -8px" }
              : { color: on ? accent : "#fff", WebkitTextStroke: `14px ${INK}`, paintOrder: "stroke fill" }}>{w.text}</span>
          );
        })}
      </div>
    </div>
  );
};

/** Grafik sahnelerin zemini: kanal renginden türeyen düz renk ve yavaş hareket eden büyük biçim. */
const Backdrop: React.FC<{ accent: string; index: number }> = ({ accent, index }) => {
  const f = useCurrentFrame();
  const light = index % 3 === 1;
  const bg = light ? accent : INK;
  const shape = light ? "rgba(255,255,255,0.22)" : `${accent}1F`;
  const drift = f * 0.7;
  return (
    <AbsoluteFill style={{ background: bg, overflow: "hidden" }}>
      <svg width="1080" height="1920" style={{ position: "absolute" }}>
        {index % 2 === 0
          ? <g fill="none" stroke={shape} strokeWidth="70">{[260, 470, 680, 890].map((r) => <circle key={r} cx={index % 4 ? 1000 : 80} cy={380} r={r + drift} />)}</g>
          : <g stroke={shape} strokeWidth="90">{Array.from({ length: 12 }, (_, i) => <line key={i} x1={-900 + i * 260 + drift} y1={1920} x2={200 + i * 260 + drift} y2={0} />)}</g>}
      </svg>
    </AbsoluteFill>
  );
};
const inkOn = (accent: string, index: number) => (index % 3 === 1 ? (luminance(accent) > 0.5 ? INK : "#fff") : PAPER);
const markOn = (accent: string, index: number) => (index % 3 === 1 ? (luminance(accent) > 0.5 ? INK : "#fff") : accent);

const Stage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top: 260, height: 1010, display: "flex", flexDirection: "column", justifyContent: "center", gap: 48, fontFamily: FONT }}>{children}</div>
);
const Heading: React.FC<{ text: string; color: string; size?: number }> = ({ text, color, size = 104 }) => {
  const p = usePop(0);
  if (!text) return null;
  return <div style={{ color, fontSize: fit(text, size, 870), fontWeight: 750, lineHeight: 1.05, letterSpacing: "-0.03em", opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}>{text}</div>;
};

const BigNumber: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const f = useCurrentFrame();
  const v = s.number_value ?? 0;
  const decimals = Number.isInteger(v) ? 0 : Math.min(2, String(v).split(".")[1]?.length ?? 0);
  // Yıllar sıfırdan sayılmaz ve binlik nokta almaz.
  const year = Number.isInteger(v) && v >= 1000 && v <= 2100 && !s.number_suffix.trim() && !s.number_prefix.trim();
  const p = interpolate(f, [2, 32], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const cur = year ? v : v * p;
  const fmt = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: !year });
  const full = `${s.number_prefix}${fmt(v)}`;
  const unit = s.number_suffix.trim();
  const pop = usePop(0, 12);
  return (
    <Stage>
      <div style={{ color: mark, fontSize: Math.min(400, 870 / (full.length * 0.56)), fontWeight: 800, lineHeight: 0.9, letterSpacing: "-0.05em", fontVariantNumeric: "tabular-nums", transform: `scale(${0.8 + pop * 0.2})`, transformOrigin: "left center", whiteSpace: "nowrap" }}>
        {s.number_prefix}{fmt(cur)}
      </div>
      {unit ? <div style={{ color: mark, fontSize: fit(unit, 110, 870), fontWeight: 700, lineHeight: 1, letterSpacing: "-0.03em", marginTop: -20 }}>{unit}</div> : null}
      <Heading text={s.headline} color={ink} />
    </Stage>
  );
};

/** Madde, sahnenin süresine yayılır; yaklaşık olarak söylendiği sırada belirir. */
const useReveal = (count: number, s: TimedScene) => {
  const f = useCurrentFrame();
  const span = Math.max(12, s.duration * FPS * 0.6);
  return (i: number) => spring({ frame: f - 8 - (span / count) * i, fps: FPS, config: { damping: 16, stiffness: 150 } });
};
const List: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const reveal = useReveal(s.items.length, s);
  return (
    <Stage>
      <Heading text={s.headline} color={mark} size={116} />
      <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
        {s.items.map((it, i) => {
          const p = reveal(i);
          return (
            <div key={i} style={{ opacity: p, transform: `translateX(${(1 - p) * -70}px)`, borderTop: `6px solid ${mark}`, paddingTop: 24, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 30, color: ink }}>
              <span style={{ fontSize: fit(it.label, 84, it.display && it.display !== it.label ? 520 : 870), fontWeight: 650, lineHeight: 1.1, letterSpacing: "-0.02em" }}>{it.label}</span>
              {it.display && it.display !== it.label ? <span style={{ fontSize: fit(it.display, 66, 330), fontWeight: 800, color: mark, textAlign: "right", flexShrink: 0, maxWidth: 380 }}>{it.display}</span> : null}
            </div>
          );
        })}
      </div>
    </Stage>
  );
};
const Versus: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const reveal = useReveal(2, s);
  return (
    <Stage>
      <Heading text={s.headline} color={ink} size={100} />
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        {s.items.slice(0, 2).map((it, i) => {
          const p = reveal(i);
          const solid = i === 1;
          return (
            <div key={i} style={{ opacity: Math.min(1, p * 1.5), transform: `translateX(${(1 - p) * (i ? 120 : -120)}px)`, background: solid ? mark : "transparent", border: `6px solid ${mark}`, color: solid ? (luminance(mark) > 0.5 ? INK : "#fff") : ink, borderRadius: 28, padding: "38px 44px" }}>
              <div style={{ fontSize: fit(it.label, 62, 760), fontWeight: 600, lineHeight: 1.1 }}>{it.label}</div>
              <div style={{ fontSize: fit(it.display || " ", 150, 760), fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1.05, marginTop: 10 }}>{it.display}</div>
            </div>
          );
        })}
      </div>
    </Stage>
  );
};
const Bars: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const reveal = useReveal(s.items.length, s);
  const max = Math.max(...s.items.map((i) => i.value ?? 0), 1e-9);
  const dense = s.items.length > 3;
  return (
    <Stage>
      <Heading text={s.headline} color={ink} size={dense ? 84 : 104} />
      <div style={{ display: "flex", flexDirection: "column", gap: dense ? 20 : 34 }}>
        {s.items.map((it, i) => {
          const p = reveal(i);
          const top = (it.value ?? 0) === max;
          return (
            <div key={i} style={{ opacity: Math.min(1, p * 2) }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 20, color: ink, fontSize: fit(it.label, dense ? 46 : 58, 580), fontWeight: 650, marginBottom: dense ? 6 : 12, lineHeight: 1.1 }}>
                <span style={{ overflowWrap: "anywhere" }}>{it.label}</span><span style={{ fontWeight: 800, fontSize: dense ? 54 : 72, whiteSpace: "nowrap" }}>{it.display}</span>
              </div>
              <div style={{ height: dense ? 50 : 84, width: `${Math.max(1.5, ((it.value ?? 0) / max) * 100 * p)}%`, background: mark, opacity: top ? 1 : 0.5, borderRadius: 10 }} />
            </div>
          );
        })}
      </div>
    </Stage>
  );
};
const Emphasis: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const f = useCurrentFrame();
  const words = s.headline.split(/\s+/).filter(Boolean);
  const size = fit(s.headline, 176, 860);
  return (
    <Stage>
      <div style={{ display: "flex", flexWrap: "wrap", gap: `0 ${size * 0.24}px`, fontSize: size, fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.04em" }}>
        {words.map((w, i) => {
          const p = spring({ frame: f - i * 3, fps: FPS, config: { damping: 14, stiffness: 190 } });
          return <span key={i} style={{ color: i === words.length - 1 ? mark : ink, opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 70}px) rotate(${(1 - p) * 4}deg)`, display: "inline-block" }}>{w}</span>;
        })}
      </div>
    </Stage>
  );
};

const Footage: React.FC<{ s: TimedScene; index: number; frames: number }> = ({ s, index, frames }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = f / frames;
  const zoom = index % 2 ? 1.16 - p * 0.12 : 1.04 + p * 0.12;
  const pan = s.asset_kind === "image" ? (index % 4 < 2 ? 1 : -1) * (p - 0.5) * 46 : 0;
  const fill: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom}) translateX(${pan}px)` };
  const head = usePop(4);
  return (
    <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
      {s.asset_kind === "video"
        ? <Loop durationInFrames={Math.max(30, Math.floor((s.asset_seconds ?? 5) * fps) - 2)}><OffthreadVideo src={s.asset!} muted style={fill} /></Loop>
        : <Img src={s.asset!} style={fill} />}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(8,10,14,.62) 0%, rgba(8,10,14,.12) 34%, rgba(8,10,14,.05) 55%, rgba(8,10,14,.72) 100%)" }} />
      {s.headline && index > 0 ? (
        <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top: 270, fontFamily: FONT, fontWeight: 780, fontSize: fit(s.headline, 96, 860), lineHeight: 1.05, letterSpacing: "-0.03em", color: "#fff", textShadow: "0 4px 30px rgba(0,0,0,.55)", opacity: head, transform: `translateY(${(1 - head) * 30}px)` }}>{s.headline}</div>
      ) : null}
    </AbsoluteFill>
  );
};

/** İlk karede okunur: izleyici kaydırmadan önce videonun ne dediğini görür. */
const Hook: React.FC<{ text: string; accent: string }> = ({ text, accent }) => {
  const f = useCurrentFrame();
  const scale = interpolate(f, [0, 8], [1.08, 1], out);
  const size = fit(text, 128, 800);
  return (
    <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top: 300, fontFamily: FONT, transform: `scale(${scale})`, transformOrigin: "left top" }}>
      <span style={{ background: accent, color: luminance(accent) > 0.5 ? INK : "#fff", fontSize: size, fontWeight: 800, lineHeight: 1.22, letterSpacing: "-0.03em", padding: "6px 24px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone", borderRadius: 14 }}>{text}</span>
    </div>
  );
};

const SceneView: React.FC<{ s: TimedScene; index: number; frames: number; accent: string; hook: string }> = ({ s, index, frames, accent, hook }) => {
  const f = useCurrentFrame();
  const ink = inkOn(accent, index), mark = markOn(accent, index);
  const footage = Boolean(s.asset);
  const showHook = index === 0 && hook && (footage || s.visual === "vurgu");
  const enter = index === 0 ? 1 : interpolate(f, [0, 7], [0, 1], out);
  const graphic = { buyuk_sayi: BigNumber, liste: List, karsilastirma: Versus, cubuk_grafik: Bars, vurgu: Emphasis, stok: Emphasis, gorsel: Emphasis }[s.visual];
  return (
    <AbsoluteFill style={{ transform: `translateY(${(1 - enter) * 150}px) scale(${1.05 - enter * 0.05})`, opacity: index === 0 ? 1 : Math.min(1, enter * 2.5) }}>
      {footage ? <Footage s={s} index={index} frames={frames} /> : (
        <><Backdrop accent={accent} index={index} />{showHook ? null : React.createElement(graphic, { s, ink, mark })}</>
      )}
      {showHook ? <Hook text={hook} accent={index % 3 === 1 ? INK : accent} /> : null}
      <Caption scene={s} accent={accent} light={!footage && index % 3 === 1} />
      <Audio src={s.audio} />
    </AbsoluteFill>
  );
};

export const Short: React.FC<ShortProps> = ({ scenes, hook, accent, music, musicVolume }) => {
  const { durationInFrames } = useVideoConfig();
  const f = useCurrentFrame();
  let at = 0;
  return (
    <AbsoluteFill style={{ background: INK }}>
      {scenes.map((s, i) => {
        const from = at, frames = sceneFrames(s);
        at += frames;
        // Giriş geçişinin altında önceki sahne birkaç kare daha görünür kalır.
        const tail = i < scenes.length - 1 ? 7 : 0;
        return (
          <Sequence key={i} from={from} durationInFrames={frames + tail}>
            <SceneView s={s} index={i} frames={frames + tail} accent={accent} hook={hook} />
          </Sequence>
        );
      })}
      {music ? <Audio src={music} loop volume={(k) => musicVolume * interpolate(k, [0, 10, durationInFrames - 30, durationInFrames], [0, 1, 1, 0], clamp)} /> : null}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 12, background: INK }}><div style={{ height: 12, width: `${(f / durationInFrames) * 100}%`, background: accent }} /></div>
    </AbsoluteFill>
  );
};
