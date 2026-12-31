import "@fontsource-variable/bricolage-grotesque/index.css";
import "@fontsource-variable/fraunces/index.css";
import "@fontsource-variable/instrument-sans/index.css";
import React from "react";
import {
  AbsoluteFill, Audio, Easing, Img, Loop, OffthreadVideo, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig,
} from "remotion";
import { FPS, sceneFrames } from "../src/core/timing";
import type { Theme, TimedScene } from "../src/core/types";
import { Living } from "./Living";
import { LOOKS, mix, readable, surface, textOn, type Look, type Surface } from "./look";

export type ShortProps = {
  scenes: TimedScene[]; hook: string; accent: string; theme: Theme; seed: number; channel: string; music: string | null; musicVolume: number;
} & Record<string, unknown>;

const ENTER = 10;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const out = { ...clamp, easing: Easing.out(Easing.cubic) };
/** Platform düğmeleri sağda ve altta yer kaplar; yazılar bu alanın dışında kalır. */
const SAFE = { left: 80, right: 130 };
const LookContext = React.createContext<Look & { theme: Theme }>({ ...LOOKS.enerjik, theme: "enerjik" });
const useLook = () => React.useContext(LookContext);

const usePop = (delay = 0, damping = 15) => {
  const f = useCurrentFrame();
  return spring({ frame: f - delay, fps: FPS, config: { damping, stiffness: 170, mass: 0.7 } });
};
/** Uzun Türkçe kelimeler taşmasın diye punto, en uzun kelimeye ve toplam uzunluğa göre seçilir. */
const fit = (text: string, max: number, width: number) => {
  const longest = Math.max(1, ...text.split(/\s+/).map((w) => w.length));
  return Math.min(max, width / (longest * 0.6), max * Math.max(0.5, 1.25 - text.length / 90));
};

/** `s` boşsa altyazı görüntü üstündedir: beyaz yazı, koyu kontur. */
const Caption: React.FC<{ scene: TimedScene; accent: string; s: Surface | null }> = ({ scene, accent, s }) => {
  const look = useLook();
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
  const outline = !s || !s.light;
  const bright = readable(accent, look.dark, 5);
  return (
    <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top: 1330, height: 210, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `scale(${pop})`, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "4px 18px", fontFamily: look.font, fontWeight: look.weight + 40, fontSize: 72, lineHeight: 1.12, letterSpacing: "-0.02em" }}>
        {group.map((w, k) => {
          const on = t >= w.start - 0.03 && t < (group[k + 1]?.start ?? Infinity) - 0.03;
          return (
            <span key={k} style={outline
              ? { color: on ? bright : "#fff", WebkitTextStroke: `14px ${look.dark}`, paintOrder: "stroke fill" }
              : { color: on ? textOn(s!.mark, look.dark) : s!.ink, background: on ? s!.mark : "transparent", borderRadius: Math.min(12, look.radius), padding: "0 12px", margin: "0 -8px" }}>{w.text}</span>
          );
        })}
      </div>
    </div>
  );
};

const GRAIN = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3"/><feColorMatrix values="0 0 0 0 .35 0 0 0 0 .25 0 0 0 0 .12 0 0 0 .5 0"/></filter><rect width="360" height="360" filter="url(#g)" opacity=".35"/></svg>')}")`;
/** Grafik sahnelerin zemini. Biçim, konunun tasarımına göre değişir ve yavaşça hareket eder. */
const Backdrop: React.FC<{ s: Surface; accent: string; index: number }> = ({ s, accent, index }) => {
  const f = useCurrentFrame();
  const { theme } = useLook();
  const drift = f * 0.7;
  const shape = theme === "enerjik" ? (index % 3 === 1 ? "rgba(255,255,255,0.22)" : `${accent}1F`) : mix(s.bg, s.mark, theme === "arsiv" ? 0.16 : 0.12);
  return (
    <AbsoluteFill style={{ background: s.bg, overflow: "hidden" }}>
      <svg width="1080" height="1920" style={{ position: "absolute" }}>
        {theme === "enerjik" ? (index % 2 === 0
          ? <g fill="none" stroke={shape} strokeWidth="70">{[260, 470, 680, 890].map((r) => <circle key={r} cx={index % 4 ? 1000 : 80} cy={380} r={r + drift} />)}</g>
          : <g stroke={shape} strokeWidth="90">{Array.from({ length: 12 }, (_, i) => <line key={i} x1={-900 + i * 260 + drift} y1={1920} x2={200 + i * 260 + drift} y2={0} />)}</g>)
          : theme === "arsiv"
            ? <g fill="none" stroke={shape} strokeWidth="3">{Array.from({ length: 9 }, (_, i) => <circle key={i} cx={index % 2 ? 140 : 960} cy={1650} r={160 + i * 130 + drift * 0.4} />)}<rect x="34" y="34" width="1012" height="1852" strokeWidth="4" /><rect x="48" y="48" width="984" height="1824" strokeWidth="2" /></g>
            : <circle cx={index % 2 ? 120 : 1010} cy={300 + drift * 0.5} r={520 + drift * 0.4} fill={shape} />}
      </svg>
      {theme === "arsiv" ? <AbsoluteFill style={{ backgroundImage: GRAIN, mixBlendMode: s.light ? "multiply" : "overlay" }} /> : null}
    </AbsoluteFill>
  );
};

const Stage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top: 260, height: 1010, display: "flex", flexDirection: "column", justifyContent: "center", gap: 48, fontFamily: useLook().font }}>{children}</div>
);
const Heading: React.FC<{ text: string; color: string; size?: number }> = ({ text, color, size = 104 }) => {
  const p = usePop(0), look = useLook();
  if (!text) return null;
  return <div style={{ color, fontSize: fit(text, size, 870), fontWeight: look.weight - 40, lineHeight: 1.05, letterSpacing: look.spacing, opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}>{text}</div>;
};

const BigNumber: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const f = useCurrentFrame(), look = useLook();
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
      <div style={{ color: mark, fontSize: Math.min(400, 870 / (full.length * 0.56)), fontWeight: look.weight, lineHeight: 0.9, letterSpacing: "-0.05em", fontVariantNumeric: "tabular-nums", transform: `scale(${0.8 + pop * 0.2})`, transformOrigin: "left center", whiteSpace: "nowrap" }}>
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
  const reveal = useReveal(2, s), look = useLook();
  return (
    <Stage>
      <Heading text={s.headline} color={ink} size={100} />
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        {s.items.slice(0, 2).map((it, i) => {
          const p = reveal(i);
          const solid = i === 1;
          return (
            <div key={i} style={{ opacity: Math.min(1, p * 1.5), transform: `translateX(${(1 - p) * (i ? 120 : -120)}px)`, background: solid ? mark : "transparent", border: `6px solid ${mark}`, color: solid ? textOn(mark) : ink, borderRadius: look.radius + 6, padding: "38px 44px" }}>
              <div style={{ fontSize: fit(it.label, 62, 760), fontWeight: 600, lineHeight: 1.1 }}>{it.label}</div>
              <div style={{ fontSize: Math.max(78, Math.min(150, 760 / (Math.max(1, it.display.length) * 0.56))), fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1.05, marginTop: 10 }}>{it.display}</div>
            </div>
          );
        })}
      </div>
    </Stage>
  );
};
const Bars: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const reveal = useReveal(s.items.length, s), look = useLook();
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
              <div style={{ height: dense ? 50 : 84, width: `${Math.max(1.5, ((it.value ?? 0) / max) * 100 * p)}%`, background: mark, opacity: top ? 1 : 0.5, borderRadius: Math.min(10, look.radius) }} />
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

/** Olaylar çizgi üzerinde sırayla belirir. */
const Timeline: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const reveal = useReveal(s.items.length, s), look = useLook();
  const f = useCurrentFrame();
  const grow = interpolate(f, [4, Math.max(20, s.duration * FPS * 0.62)], [0, 1], clamp);
  const dense = s.items.length > 3;
  return (
    <Stage>
      <Heading text={s.headline} color={ink} size={dense ? 84 : 100} />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: dense ? 30 : 48, paddingLeft: 74 }}>
        <div style={{ position: "absolute", left: 17, top: 24, bottom: 24, width: 6, background: mark, opacity: 0.9, transform: `scaleY(${grow})`, transformOrigin: "top" }} />
        {s.items.map((it, i) => {
          const p = reveal(i);
          return (
            <div key={i} style={{ position: "relative", opacity: Math.min(1, p * 1.4), transform: `translateX(${(1 - p) * 50}px)` }}>
              <div style={{ position: "absolute", left: -74, top: dense ? 14 : 22, width: 40, height: 40, borderRadius: 40, background: mark, transform: `scale(${p})` }} />
              <div style={{ color: mark, fontSize: fit(it.display, dense ? 72 : 96, 780), fontWeight: look.weight, lineHeight: 1, letterSpacing: look.spacing, fontVariantNumeric: "lining-nums tabular-nums" }}>{it.display}</div>
              <div style={{ color: ink, fontSize: fit(it.label, dense ? 48 : 60, 780), fontWeight: 560, lineHeight: 1.15, marginTop: 8 }}>{it.label}</div>
            </div>
          );
        })}
      </div>
    </Stage>
  );
};

const Credit: React.FC<{ text?: string | null; color?: string }> = ({ text, color = "rgba(255,255,255,.88)" }) =>
  text ? <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top: 1556, textAlign: "center", fontFamily: "'Instrument Sans Variable', sans-serif", fontSize: 25, fontWeight: 500, color, textShadow: color.startsWith("rgba") ? "0 1px 8px rgba(0,0,0,.8)" : undefined, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{text}</div> : null;

/** Yazı vurgu renginde bir şerit üstünde: görüntünün üstünde her zaman okunur. */
const Strip: React.FC<{ text: string; accent: string; size: number; top?: number; bottom?: number; enter?: number; children?: React.ReactNode }> = ({ text, accent, size, top, bottom, enter = 1, children }) => {
  const look = useLook();
  return (
    <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top, bottom, fontFamily: look.font, opacity: Math.min(1, enter * 1.5), transform: `translateY(${(1 - enter) * 24}px)` }}>
      <span style={{ background: accent, color: textOn(accent, look.dark), fontSize: size, fontWeight: look.weight, lineHeight: 1.24, letterSpacing: look.spacing, padding: "6px 24px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone", borderRadius: Math.min(14, look.radius) }}>{text}</span>{children}
    </div>
  );
};

const RouteMap: React.FC<{ s: TimedScene; frames: number; accent: string; hook: boolean }> = ({ s, frames, accent, hook }) => {
  const f = useCurrentFrame();
  const look = useLook(), map = s.map!;
  const go = interpolate(f, [12, Math.max(40, frames * 0.68)], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const zoom = interpolate(f, [0, frames], [1.1, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const route = look.theme === "enerjik" ? accent : readable(accent, look.theme === "arsiv" ? "#e9ddc3" : "#edf0f2", 2.6);
  const head = usePop(3);
  const shadow = look.theme === "enerjik" ? "rgba(8,11,15,.92)" : "rgba(255,255,255,.55)";
  return (
    <AbsoluteFill style={{ background: look.dark, overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: "480px 880px" }}>
        <Img src={s.asset!} style={{ width: 1080, height: 1920 }} />
        <svg width="1080" height="1920" style={{ position: "absolute", left: 0, top: 0 }}>
          {map.route ? <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={map.route} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - go} stroke={look.theme === "enerjik" ? look.dark : "#fff"} strokeWidth={24} />
            <path d={map.route} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - go} stroke={route} strokeWidth={13} />
          </g> : null}
        </svg>
        {map.pins.map((p, i) => {
          const on = map.route ? p.at : p.at * 0.9;
          const at = 12 + on * (Math.max(40, frames * 0.68) - 12);
          const pop = spring({ frame: f - at + 2, fps: FPS, config: { damping: 12, stiffness: 190 } });
          const l = p.label;
          return (
            <React.Fragment key={i}>
              <div style={{ position: "absolute", left: l.x, top: l.y, width: l.w, height: 64, display: "flex", alignItems: "center", justifyContent: l.align === "left" ? "flex-start" : "flex-end", opacity: Math.min(1, pop * 1.2), transform: `translateX(${(1 - pop) * (l.align === "left" ? -26 : 26)}px)` }}>
                <span style={{ background: look.theme === "enerjik" ? "#F6F1E7" : "#fff", color: look.dark, fontFamily: look.font, fontWeight: look.weight - 60, fontSize: Math.min(38, (l.w - 36) / ((p.name.length + (map.pins.length > 1 ? 2 : 0)) * 0.54)), lineHeight: 1, padding: "13px 18px", borderRadius: Math.min(14, look.radius + 4), whiteSpace: "nowrap", boxShadow: "0 4px 18px rgba(0,0,0,.28)" }}>{map.pins.length > 1 ? <b style={{ marginRight: 12, opacity: 0.6 }}>{p.no ?? i + 1}</b> : null}{p.name}</span>
              </div>
              <div style={{ position: "absolute", left: p.x - 33, top: p.y - 33, width: 66, height: 66, borderRadius: 66, background: route, border: `6px solid ${look.theme === "enerjik" ? look.dark : "#fff"}`, color: textOn(route, look.dark), display: "grid", placeItems: "center", fontFamily: "'Instrument Sans Variable', sans-serif", fontWeight: 700, fontSize: 32, transform: `scale(${pop})` }}>{p.no ?? i + 1}</div>
            </React.Fragment>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${shadow} 0%, transparent 30%, transparent 64%, ${look.theme === "enerjik" ? "rgba(8,11,15,.8)" : "rgba(20,16,10,.72)"} 100%)` }} />
      {!hook && s.headline ? <Strip text={s.headline} accent={accent} size={fit(s.headline, 88, 780)} top={250} enter={head}>
        {map.km ? <div style={{ marginTop: 14, fontWeight: look.weight - 60, fontSize: 46, color: look.theme === "enerjik" ? "#fff" : look.dark, opacity: interpolate(go, [0.96, 1], [0, 1], clamp) }}>{`Yaklaşık ${map.km.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} km yürüyüş`}</div> : null}
      </Strip> : null}
      <Credit text={s.screen_credit} />
    </AbsoluteFill>
  );
};

const Footage: React.FC<{ s: TimedScene; index: number; frames: number }> = ({ s, index, frames }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const look = useLook();
  const p = f / frames;
  const zoom = index % 2 ? 1.16 - p * 0.12 : 1.04 + p * 0.12;
  const pan = s.asset_kind === "image" ? (index % 4 < 2 ? 1 : -1) * (p - 0.5) * 46 : 0;
  const at = s.focus ? `${s.focus[0]}% ${s.focus[1]}%` : "50% 50%";
  const tone = look.theme === "arsiv" ? "sepia(.28) contrast(1.04) saturate(.9)" : undefined;
  const fill: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", objectPosition: at, transform: `scale(${zoom}) translateX(${pan}px)`, transformOrigin: at, filter: tone };
  const head = usePop(4), card = usePop(2, 18);
  return (
    <AbsoluteFill style={{ background: look.dark, overflow: "hidden" }}>
      {s.visual === "gorsel" ? <Living s={s} index={index} frames={frames} tone={tone} /> : s.asset_kind === "video"
        ? <Loop durationInFrames={Math.max(30, Math.floor((s.asset_seconds ?? 5) * fps) - 2)}><OffthreadVideo src={s.asset!} muted style={fill} /></Loop>
        : s.framed ? (
          <>
            {/* Zemindeki bulanık kopya küçük çizilip büyütülür: her karede tam boy bulanıklık kurguyu yavaşlatır. */}
            <div style={{ position: "absolute", width: 270, height: 480, transform: "scale(4.3)", transformOrigin: "0 0", left: -40, top: -72, filter: `blur(11px) brightness(.5) ${tone ?? ""}` }}><Img src={s.asset!} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
            <div style={{ position: "absolute", left: 0, right: 0, top: 440, height: 860, display: "grid", placeItems: "center", opacity: Math.min(1, card * 1.6), transform: `scale(${0.94 + card * 0.06 + p * 0.05}) rotate(${look.theme === "arsiv" ? (index % 2 ? 1.4 : -1.6) : 0}deg)` }}>
              <Img src={s.asset!} style={{ maxWidth: look.theme === "arsiv" ? 940 : 1010, maxHeight: 850, minWidth: 700, objectFit: "contain", borderRadius: look.theme === "arsiv" ? 0 : look.radius, border: look.theme === "arsiv" ? "22px solid #FBF6EA" : 0, boxShadow: "0 30px 80px rgba(0,0,0,.5)", filter: tone }} />
            </div>
          </>
        ) : <Img src={s.asset!} style={fill} />}
      <AbsoluteFill style={{ background: s.framed ? "linear-gradient(180deg, transparent 60%, rgba(8,10,14,.5) 100%)" : s.title_low ? "linear-gradient(180deg, rgba(8,10,14,.18) 0%, rgba(8,10,14,.04) 35%, rgba(8,10,14,.5) 62%, rgba(8,10,14,.74) 100%)" : "linear-gradient(180deg, rgba(8,10,14,.62) 0%, rgba(8,10,14,.12) 34%, rgba(8,10,14,.05) 55%, rgba(8,10,14,.72) 100%)" }} />
      {s.headline && index > 0 ? (
        <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, ...(s.framed ? { top: 200, height: 220, display: "flex", alignItems: "flex-end" } : s.title_low ? { bottom: 640 } : { top: 270 }), fontFamily: look.font, fontWeight: look.weight - 20, fontSize: fit(s.headline, s.framed ? 84 : 96, 860), lineHeight: 1.05, letterSpacing: look.spacing, color: "#fff", textShadow: "0 4px 30px rgba(0,0,0,.55)", opacity: head, transform: `translateY(${(1 - head) * 30}px)` }}>{s.headline}</div>
      ) : null}
      <Credit text={s.screen_credit} />
    </AbsoluteFill>
  );
};

/** İlk karede okunur: izleyici kaydırmadan önce videonun ne dediğini görür. */
const Hook: React.FC<{ text: string; accent: string; low?: boolean }> = ({ text, accent, low }) => {
  const f = useCurrentFrame();
  const scale = interpolate(f, [0, 8], [1.08, 1], out);
  return <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: low ? "80px 1280px" : "80px 300px" }}><Strip text={text} accent={accent} size={fit(text, low ? 112 : 128, 800)} {...(low ? { bottom: 640 } : { top: 300 })} /></AbsoluteFill>;
};

const GRAPHICS = { buyuk_sayi: BigNumber, liste: List, karsilastirma: Versus, cubuk_grafik: Bars, zaman: Timeline, vurgu: Emphasis, harita: Emphasis, foto: Emphasis, stok: Emphasis, gorsel: Emphasis };
const SceneView: React.FC<{ s: TimedScene; index: number; frames: number; accent: string; hook: string; seed: number }> = ({ s, index, frames, accent, hook, seed }) => {
  const f = useCurrentFrame();
  const look = useLook();
  const sf = surface(look.theme, accent, index);
  const image = Boolean(s.asset);
  const showHook = Boolean(index === 0 && hook && (image || s.visual === "vurgu"));
  const e = index === 0 ? 1 : interpolate(f, [0, ENTER], [0, 1], out);
  const kind = look.enters[(seed + index) % look.enters.length];
  const move: React.CSSProperties = e >= 1 ? {} : {
    yukari: { transform: `translateY(${(1 - e) * 150}px) scale(${1.05 - e * 0.05})`, opacity: Math.min(1, e * 2.5) },
    perde: { clipPath: `inset(0 0 0 ${(1 - e) * 100}%)` },
    itme: { transform: `translateX(${(1 - e) * 1080}px)` },
    yakinlas: { transform: `scale(${1.3 - e * 0.3})`, opacity: Math.min(1, e * 1.8) },
    solma: { opacity: e },
  }[kind];
  return (
    <AbsoluteFill style={move}>
      {s.map ? <RouteMap s={s} frames={frames} accent={accent} hook={showHook} /> : image ? <Footage s={s} index={index} frames={frames} /> : (
        <><Backdrop s={sf} accent={accent} index={index} />{showHook ? null : React.createElement(GRAPHICS[s.visual], { s, ink: sf.ink, mark: sf.mark })}</>
      )}
      {showHook ? <Hook text={hook} accent={accent} low={s.title_low} /> : null}
      <Caption scene={s} accent={accent} s={image ? null : sf} />
      <Audio src={s.audio} />
    </AbsoluteFill>
  );
};

export const Short: React.FC<ShortProps> = ({ scenes, hook, accent, theme, seed, music, musicVolume }) => {
  const { durationInFrames } = useVideoConfig();
  const f = useCurrentFrame();
  const look = React.useMemo(() => ({ ...LOOKS[theme], theme }), [theme]);
  let at = 0;
  return (
    <LookContext.Provider value={look}>
      <AbsoluteFill style={{ background: look.dark }}>
        {scenes.map((s, i) => {
          const from = at, frames = sceneFrames(s);
          at += frames;
          // Giriş geçişinin altında önceki sahne birkaç kare daha görünür kalır.
          const tail = i < scenes.length - 1 ? ENTER : 0;
          return (
            <Sequence key={i} from={from} durationInFrames={frames + tail}>
              <SceneView s={s} index={i} frames={frames + tail} accent={accent} hook={hook} seed={seed} />
            </Sequence>
          );
        })}
        {music ? <Audio src={music} loop volume={(k) => musicVolume * interpolate(k, [0, 10, durationInFrames - 30, durationInFrames], [0, 1, 1, 0], clamp)} /> : null}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 12, background: look.dark }}><div style={{ height: 12, width: `${(f / durationInFrames) * 100}%`, background: accent }} /></div>
      </AbsoluteFill>
    </LookContext.Provider>
  );
};

/** Harita zemini: çizim bir kez resme çevrilir. */
export const Ground: React.FC<{ src: string } & Record<string, unknown>> = ({ src }) => <AbsoluteFill>{src ? <Img src={src} style={{ width: 1080, height: 1920 }} /> : null}</AbsoluteFill>;
