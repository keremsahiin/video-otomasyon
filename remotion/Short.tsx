import "@fontsource-variable/bricolage-grotesque/index.css";
import "./fraunces.css";
import "@fontsource-variable/instrument-sans/index.css";
import React from "react";
import {
  AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig,
} from "remotion";
import { countUp, numberWords } from "../src/core/count";
import { FPS, chartOf, drift } from "../src/core/timing";
import { SOURCE, footFor, shrink, textHeight } from "../src/core/wrap";
import type { Clip, Palette, Theme, TimedScene } from "../src/core/types";
import { Living } from "./Living";
import { LOOKS, lum, mix, readable, surface, textOn, type Look, type Surface } from "./look";

export type ShortProps = {
  scenes: TimedScene[]; hook: string; accent: string; theme: Theme; seed: number; channel: string; palette: Palette | null; source: string;
} & Record<string, unknown>;

const ENTER = 10;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const out = { ...clamp, easing: Easing.out(Easing.cubic) };
/** Platform düğmeleri sağda ve altta yer kaplar; yazılar bu alanın dışında kalır. */
const SAFE = { left: 80, right: 130 };
/** `over`: yazı gerçek görüntünün üstünde duruyor. */
type FullLook = Look & { theme: Theme; mute: boolean; over?: boolean; /** Ekran yazısının en alt çizgisi; altında altyazı ve kaynak durur. */ foot: number; /** İstekte sayılar için söylenen renk; bütün rakamlar bu renkte olur. */ num?: string };
const LookContext = React.createContext<FullLook>({ ...LOOKS.enerjik, theme: "enerjik", mute: false, foot: 640 });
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

/** Sayı, sahnenin başında hızla sıfırdan kendi değerine çıkar. */
const Count: React.FC<{ text: string; delay?: number }> = ({ text, delay = 0 }) => {
  const p = interpolate(useCurrentFrame() - delay, [2, 30], [0, 1], out);
  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{countUp(text, p)}</span>;
};
/** Yazı alanının yüksekliği; altı altyazıya aittir. */
const ROOM = 1010, TOP = 260;
const useRoom = () => Math.min(ROOM, 1920 - TOP - useLook().foot);
/** Başlık ve satırların arkasındaki levha düşünce maddelere kalan yer. */
const roomUnder = (room: number, title: string, size: number) => room - 48 - 68 - (title ? textHeight(title, fit(title, size, 870), 870, 1.05) : 0);
const Stage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ textShadow: useLook().over ? "0 4px 26px rgba(0,0,0,.75)" : undefined, position: "absolute", left: SAFE.left, right: SAFE.right, top: TOP, height: useRoom(), display: "flex", flexDirection: "column", justifyContent: "center", gap: 48, fontFamily: useLook().font }}>{children}</div>
);
/** İstekte sayı rengi söylendiyse yazının içindeki rakamlar o renkte olur. */
const Tinted: React.FC<{ text: string }> = ({ text }) => {
  const look = useLook(), words = text.split(/\s+/), hot = numberWords(words);
  if (!look.num || !hot.some(Boolean)) return <Count text={text} />;
  return <>{words.map((w, i) => <span key={i} style={hot[i] ? { color: look.num } : undefined}>{i ? " " : ""}{hot[i] && countUp(text, 0) !== text ? <Count text={w} /> : w}</span>)}</>;
};
const Heading: React.FC<{ text: string; color: string; size?: number }> = ({ text, color, size = 104 }) => {
  const p = usePop(0), look = useLook();
  if (!text) return null;
  return <div style={{ color, fontSize: fit(text, size, 870), fontWeight: look.weight - 40, lineHeight: 1.05, letterSpacing: look.spacing, opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}><Tinted text={text} /></div>;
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
const revealAt = (i: number, count: number, s: TimedScene) => 8 + (Math.max(12, Math.min(s.duration * FPS, s.frames) * 0.6) / count) * i;
const useReveal = (count: number, s: TimedScene) => {
  const f = useCurrentFrame();
  return (i: number) => spring({ frame: f - revealAt(i, count, s), fps: FPS, config: { damping: 16, stiffness: 150 } });
};
/** Kalabalık görüntünün üstünde satırlar okunsun diye arkalarına yarı saydam zemin girer. */
const usePlate = (): React.CSSProperties => { const look = useLook(), p = usePop(2, 20); return look.over ? { background: `rgba(6,9,12,${0.58 * Math.min(1, p)})`, borderRadius: look.radius + 6, padding: "34px 36px", margin: "0 -36px" } : {}; };
const List: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const reveal = useReveal(s.items.length, s), plate = usePlate(), side = (it: TimedScene["items"][number]) => Boolean(it.display && it.display !== it.label);
  const size = (it: TimedScene["items"][number], k: number) => fit(it.label, 84 * k, side(it) ? 520 : 870);
  const k = shrink(roomUnder(useRoom(), s.headline, 116), (x) => s.items.reduce((n, it) => n + 30 * x + textHeight(it.label, size(it, x), side(it) ? 500 : 860), 34 * x * (s.items.length - 1)));
  return (
    <Stage>
      <Heading text={s.headline} color={mark} size={116} />
      <div style={{ display: "flex", flexDirection: "column", gap: 34 * k, ...plate }}>
        {s.items.map((it, i) => {
          const p = reveal(i);
          return (
            <div key={i} style={{ opacity: p, transform: `translateX(${(1 - p) * -70}px)`, borderTop: `6px solid ${mark}`, paddingTop: 24 * k, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 30, color: ink }}>
              <span style={{ fontSize: size(it, k), fontWeight: 650, lineHeight: 1.1, letterSpacing: "-0.02em" }}><Tinted text={it.label} /></span>
              {side(it) ? <span style={{ fontSize: fit(it.display, Math.max(54, 66 * k), 330), fontWeight: 800, color: mark, textAlign: "right", flexShrink: 0, maxWidth: 380 }}><Count text={it.display} delay={revealAt(i, s.items.length, s)} /></span> : null}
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
          const solid = i === 1 && !look.num;
          return (
            <div key={i} style={{ opacity: Math.min(1, p * 1.5), transform: `translateX(${(1 - p) * (i ? 120 : -120)}px)`, background: solid ? mark : look.over ? "rgba(6,9,12,.62)" : "transparent", textShadow: solid ? "none" : undefined, border: `6px solid ${mark}`, color: solid ? textOn(mark) : ink, borderRadius: look.radius + 6, padding: "38px 44px" }}>
              <div style={{ fontSize: fit(it.label, 62, 760), fontWeight: 600, lineHeight: 1.1 }}>{it.label}</div>
              <div style={{ fontSize: Math.max(78, Math.min(150, 760 / (Math.max(1, it.display.length) * 0.56))), fontWeight: 800, color: look.num, letterSpacing: "-0.04em", lineHeight: 1.05, marginTop: 10 }}><Count text={it.display} delay={revealAt(i, 2, s)} /></div>
            </div>
          );
        })}
      </div>
    </Stage>
  );
};
/** Beş değere kadar derinliği olan sütunlar; en büyüğü vurgu rengindedir. Yazılar izleyiciye dönük durur. */
const Columns: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const reveal = useReveal(s.items.length, s), look = useLook(), f = useCurrentFrame();
  const n = s.items.length, max = Math.max(...s.items.map((i) => i.value ?? 0), 1e-9), pitch = 870 / n, w = Math.min(190, pitch * 0.54), room = pitch * 0.9;
  // Büyük harfli yazı geniştir; yan sütunun yazısına girmesin diye punto en uzun kelimeden hesaplanır.
  const size = (text: string, most: number) => Math.min(most, room / (Math.max(1, ...text.split(/\s+/).map((x) => x.length)) * (n > 4 && !/\p{Lu}{2}/u.test(text) ? 0.62 : 0.76)));
  const big = Math.min(...s.items.map((it) => size(it.display, 96))), small = Math.min(...s.items.map((it) => size(it.label, 40)));
  const turn = -20 + interpolate(f, [0, s.frames], [0, 8], clamp), plain = mix(ink, look.dark, 0.12);
  const box = (c: string, d: string): React.CSSProperties => ({ position: "absolute", display: "block", background: `linear-gradient(180deg, ${c}, ${d})` });
  return (
    <Stage>
      <Heading text={s.headline} color={ink} size={88} />
      <div style={{ position: "relative", height: 760, perspective: 1800, perspectiveOrigin: "50% 10%", transform: "scale(1.08)" }}>
        <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateX(-12deg) rotateY(${turn}deg)` }}>
          {s.items.map((it, i) => {
            const p = reveal(i), top = (it.value ?? 0) === max, c = top ? mark : plain, h = Math.max(10, ((it.value ?? 0) / max) * 400 * p);
            return (
              <div key={i} style={{ position: "absolute", bottom: 40, left: pitch * i + (pitch - w) / 2 - 14, width: w, height: h, transformStyle: "preserve-3d", opacity: Math.min(1, p * 3) }}>
                <i style={{ ...box(mix(c, "#000000", 0.45), mix(c, "#000000", 0.68)), top: 0, height: h, left: w, width: w, transformOrigin: "0 0", transform: "rotateY(90deg)" }} />
                <i style={{ ...box(mix(c, "#ffffff", 0.35), mix(c, "#ffffff", 0.2)), top: 0, left: 0, width: w, height: w, transformOrigin: "0 0", transform: "rotateX(-90deg)" }} />
                <i style={{ ...box(c, mix(c, "#000000", 0.5)), top: 0, left: 0, width: w, height: h }} />
                <div style={{ position: "absolute", left: (w - room) / 2 + 12, width: room, bottom: "100%", marginBottom: 26 + w * 0.34, transform: `rotateY(${-turn}deg) rotateX(12deg)`, transformOrigin: "50% 100%" }}>
                  <div style={{ color: top ? mark : look.num ?? ink, fontSize: big, fontWeight: look.weight, lineHeight: 0.95, letterSpacing: "-0.04em" }}>{it.display.split(/\s+/).map((x, k) => <div key={k} style={/\d/.test(x) ? { fontSize: Math.min(big * 1.7, room / (x.length * 0.66)) } : undefined}>{/\d/.test(x) && countUp(it.display, 0) !== it.display ? <Count text={x} delay={revealAt(i, n, s)} /> : x}</div>)}</div>
                  <div style={{ color: ink, fontSize: small, fontWeight: 650, lineHeight: 1.1, marginTop: 8 }}>{it.label}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Stage>
  );
};
const Bars: React.FC<{ s: TimedScene; ink: string; mark: string }> = (o) => (chartOf(o.s) === "sutun" ? <Columns {...o} /> : <Rows {...o} />);
const Rows: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const reveal = useReveal(s.items.length, s), look = useLook(), plate = usePlate();
  const max = Math.max(...s.items.map((i) => i.value ?? 0), 1e-9);
  const dense = s.items.length > 3;
  return (
    <Stage>
      <Heading text={s.headline} color={ink} size={dense ? 84 : 104} />
      <div style={{ display: "flex", flexDirection: "column", gap: dense ? 20 : 34, ...plate }}>
        {s.items.map((it, i) => {
          const p = reveal(i);
          const top = (it.value ?? 0) === max;
          return (
            <div key={i} style={{ opacity: Math.min(1, p * 2) }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 20, color: ink, fontSize: fit(it.label, dense ? 46 : 58, 580), fontWeight: 650, marginBottom: dense ? 6 : 12, lineHeight: 1.1 }}>
                <span style={{ overflowWrap: "anywhere" }}>{it.label}</span><span style={{ fontWeight: 800, color: look.num, fontSize: dense ? 54 : 72, whiteSpace: "nowrap" }}><Count text={it.display} delay={revealAt(i, s.items.length, s)} /></span>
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
  const size = fit(s.headline, 176, 860), hot = numberWords(words), digits = hot.some(Boolean);
  return (
    <Stage>
      <div style={{ display: "flex", flexWrap: "wrap", gap: `0 ${size * 0.24}px`, fontSize: size, fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.04em" }}>
        {words.map((w, i) => {
          const p = spring({ frame: f - i * 3, fps: FPS, config: { damping: 14, stiffness: 190 } });
          return <span key={i} style={{ color: (digits ? hot[i] : i === words.length - 1) ? mark : ink, opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 70}px) rotate(${(1 - p) * 4}deg)`, display: "inline-block" }}>{/\d/.test(w) && countUp(s.headline, 0) !== s.headline ? <Count text={w} delay={i * 3} /> : w}</span>;
        })}
      </div>
    </Stage>
  );
};

/** Olaylar çizgi üzerinde sırayla belirir. */
const Timeline: React.FC<{ s: TimedScene; ink: string; mark: string }> = ({ s, ink, mark }) => {
  const reveal = useReveal(s.items.length, s), look = useLook();
  const f = useCurrentFrame();
  const plate = usePlate();
  const grow = interpolate(f, [4, Math.max(20, s.duration * FPS * 0.62)], [0, 1], clamp);
  const dense = s.items.length > 3, [big, small, gap] = dense ? [72, 48, 30] : [96, 60, 48];
  const k = shrink(roomUnder(useRoom(), s.headline, dense ? 84 : 100), (x) => s.items.reduce((n, it) => n + textHeight(it.display, fit(it.display, big * x, 780), 780, 1) + 8 + textHeight(it.label, fit(it.label, small * x, 780), 780, 1.15), gap * x * (s.items.length - 1)));
  return (
    <Stage>
      <Heading text={s.headline} color={ink} size={dense ? 84 : 100} />
      <div style={plate}><div style={{ position: "relative", display: "flex", flexDirection: "column", gap: gap * k, paddingLeft: 74 }}>
        <div style={{ position: "absolute", left: 17, top: 24, bottom: 24, width: 6, background: mark, opacity: 0.9, transform: `scaleY(${grow})`, transformOrigin: "top" }} />
        {s.items.map((it, i) => {
          const p = reveal(i);
          return (
            <div key={i} style={{ position: "relative", opacity: Math.min(1, p * 1.4), transform: `translateX(${(1 - p) * 50}px)` }}>
              <div style={{ position: "absolute", left: -74, top: Math.max(0, (big * k - 44) / 2), width: 40, height: 40, borderRadius: 40, background: mark, transform: `scale(${p})` }} />
              <div style={{ color: mark, fontSize: fit(it.display, big * k, 780), fontWeight: look.weight, lineHeight: 1, letterSpacing: look.spacing, fontVariantNumeric: "lining-nums tabular-nums" }}>{it.display}</div>
              <div style={{ color: ink, fontSize: fit(it.label, small * k, 780), fontWeight: 560, lineHeight: 1.15, marginTop: 8 }}>{it.label}</div>
            </div>
          );
        })}
      </div>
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

const toneOf = (look: FullLook) => [look.theme === "arsiv" ? "sepia(.28) contrast(1.04) saturate(.9)" : "", look.mute ? "saturate(.12) contrast(1.08)" : ""].join(" ").trim() || undefined;
const CUT = 5;
/** Tek çekim: video kendi hareketiyle, fotoğraf yavaş kamera hareketiyle akar. */
const ClipView: React.FC<{ c: Clip; n: number; frames: number; framed: boolean; dim: boolean }> = ({ c, n, frames, framed, dim }) => {
  // Gece çekimi gibi koyu görüntü grafiğin arkasında kaybolmasın.
  const lift = dim && (c.light ?? 0.3) < 0.3 ? ` brightness(${1 + (0.3 - c.light!) * 1.2})` : "";
  const f = useCurrentFrame(), look = useLook(), tone = `${toneOf(look) ?? ""}${lift}`.trim() || undefined, card = usePop(2, 18), p = f / frames;
  const near = c.close && !framed;
  const zoomAt = (q: number) => (near ? 1.5 - q * 0.1 : c.kind === "video" ? 1 + q * 0.05 : n % 2 ? 1.16 - q * 0.12 : 1.04 + q * 0.12), zoom = zoomAt(p);
  const at = `${c.focus[0]}% ${c.focus[1]}%`, origin = near ? (n % 2 ? "24% 38%" : "76% 44%") : at, pan = c.kind === "image" ? drift(p, n % 4 < 2 ? 1 : -1, zoomAt, parseFloat(origin) / 100) : 0;
  const fill: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", objectPosition: at, transform: `scale(${zoom}) translateX(${pan}px)`, transformOrigin: origin, filter: tone };
  return (
    <AbsoluteFill style={{ opacity: c.from ? interpolate(f, [0, CUT], [0, 1], clamp) : 1, overflow: "hidden", background: look.dark }}>
      {c.kind === "video" ? <OffthreadVideo src={c.file} trimBefore={c.skip || undefined} muted style={fill} /> : framed ? (
        <>
          {/* Zemindeki bulanık kopya küçük çizilip büyütülür: her karede tam boy bulanıklık kurguyu yavaşlatır. */}
          <div style={{ position: "absolute", width: 270, height: 480, transform: "scale(4.3)", transformOrigin: "0 0", left: -40, top: -72, filter: `blur(11px) brightness(.5) ${tone ?? ""}` }}><Img src={c.file} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
          <div style={{ position: "absolute", left: 0, right: 0, top: 440, height: 860, display: "grid", placeItems: "center", opacity: Math.min(1, card * 1.6), transform: `scale(${0.94 + card * 0.06 + p * 0.05}) rotate(${look.theme === "arsiv" ? (n % 2 ? 1.4 : -1.6) : 0}deg)` }}>
            <Img src={c.file} style={{ maxWidth: look.theme === "arsiv" ? 940 : 1010, maxHeight: 850, minWidth: 700, objectFit: "contain", borderRadius: look.theme === "arsiv" ? 0 : look.radius, border: look.theme === "arsiv" ? "22px solid #FBF6EA" : 0, boxShadow: "0 30px 80px rgba(0,0,0,.5)", filter: tone }} />
          </div>
        </>
      ) : <Img src={c.file} style={fill} />}
    </AbsoluteFill>
  );
};
/** Sahnenin çekimleri art arda. `dim`: önünde grafik var, görüntü karartılır. */
const Clips: React.FC<{ s: TimedScene; index: number; frames: number; dim: boolean }> = ({ s, index, frames, dim }) => {
  const f = useCurrentFrame(), list = s.clips!;
  const now = list.findLast((c) => f >= c.from) ?? list[0], framed = !dim && Boolean(now.framed);
  const k = interpolate(now.light ?? 0.3, [0.08, 0.5, 0.8], [0.65, 1.1, 1.45], clamp);
  return (
    <AbsoluteFill>
      {list.map((c, k) => {
        const last = k === list.length - 1, n = last ? frames - c.from : c.frames + CUT;
        return <Sequence key={k} from={c.from} durationInFrames={Math.max(1, n)}><ClipView c={c} n={index + k} frames={n} framed={!dim && Boolean(c.framed)} dim={dim} /></Sequence>;
      })}
      <AbsoluteFill style={{ background: dim ? `linear-gradient(180deg, rgba(5,8,11,${0.66 * k}) 0%, rgba(5,8,11,${0.42 * k}) 45%, rgba(5,8,11,${0.7 * k}) 100%)` : framed ? "linear-gradient(180deg, transparent 60%, rgba(8,10,14,.5) 100%)" : s.title_low ? "linear-gradient(180deg, rgba(8,10,14,.18) 0%, rgba(8,10,14,.04) 35%, rgba(8,10,14,.5) 62%, rgba(8,10,14,.74) 100%)" : "linear-gradient(180deg, rgba(8,10,14,.62) 0%, rgba(8,10,14,.12) 34%, rgba(8,10,14,.05) 55%, rgba(8,10,14,.72) 100%)" }} />
      <Credit text={now.screen} />
    </AbsoluteFill>
  );
};
/** Görüntünün üstünde kısa başlık. */
const Title: React.FC<{ s: TimedScene }> = ({ s }) => {
  const look = useLook(), head = usePop(4), framed = Boolean(s.clips?.[0]?.framed);
  return s.headline ? (
    <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, ...(framed ? { top: 200, height: 220, display: "flex", alignItems: "flex-end" } : s.title_low ? { bottom: look.foot } : { top: 270 }), fontFamily: look.font, fontWeight: look.weight - 20, fontSize: fit(s.headline, framed ? 84 : 96, 860), lineHeight: 1.05, letterSpacing: look.spacing, color: "#fff", textShadow: "0 4px 30px rgba(0,0,0,.55)", opacity: head, transform: `translateY(${(1 - head) * 30}px)` }}><Count text={s.headline} /></div>
  ) : null;
};
const Drawn: React.FC<{ s: TimedScene; index: number; frames: number }> = ({ s, index, frames }) => {
  const look = useLook();
  return (
    <AbsoluteFill style={{ background: look.dark, overflow: "hidden" }}>
      <Living s={s} index={index} frames={frames} tone={toneOf(look)} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(8,10,14,.62) 0%, rgba(8,10,14,.12) 34%, rgba(8,10,14,.05) 55%, rgba(8,10,14,.72) 100%)" }} />
    </AbsoluteFill>
  );
};

/** İlk karede okunur: izleyici kaydırmadan önce videonun ne dediğini görür. */
const Hook: React.FC<{ text: string; accent: string; low?: boolean }> = ({ text, accent, low }) => {
  const f = useCurrentFrame();
  const scale = interpolate(f, [0, 8], [1.08, 1], out), { foot } = useLook();
  return <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: low ? "80px 1280px" : "80px 300px" }}><Strip text={text} accent={accent} size={fit(text, low ? 112 : 128, 800)} {...(low ? { bottom: foot } : { top: 300 })} /></AbsoluteFill>;
};

const IMAGES: TimedScene["visual"][] = ["foto", "stok", "gorsel", "harita"];
const GRAPHICS = { buyuk_sayi: BigNumber, liste: List, karsilastirma: Versus, cubuk_grafik: Bars, zaman: Timeline, vurgu: Emphasis, harita: Emphasis, foto: Emphasis, stok: Emphasis, gorsel: Emphasis };
const SceneView: React.FC<{ s: TimedScene; index: number; frames: number; accent: string; palette: Palette | null; hook: string; seed: number; source: string }> = ({ s, index, frames, accent, palette, hook, seed, source }) => {
  const f = useCurrentFrame();
  const look = { ...useLook(), foot: footFor(source) };
  const sf = surface(look.theme, accent, index, palette), clips = Boolean(s.clips?.length);
  const picture = IMAGES.includes(s.visual);
  const showHook = Boolean(index === 0 && hook && (picture || s.visual === "vurgu"));
  const ink = clips ? readable(palette?.text ?? "#ffffff", look.dark, 7) : sf.ink, mark = clips ? readable(palette?.number ?? accent, look.dark, 5) : sf.mark;
  const e = index === 0 ? 1 : interpolate(f, [0, ENTER], [0, 1], out);
  const kind = s.cut?.enter ?? look.enters[(seed + index) % look.enters.length];
  const move: React.CSSProperties = e >= 1 ? {} : {
    yukari: { transform: `translateY(${(1 - e) * 150}px) scale(${1.05 - e * 0.05})`, opacity: Math.min(1, e * 2.5) },
    perde: { clipPath: `inset(0 0 0 ${(1 - e) * 100}%)` },
    itme: { transform: `translateX(${(1 - e) * 1080}px)` },
    yakinlas: { transform: `scale(${1.3 - e * 0.3})`, opacity: Math.min(1, e * 1.8) },
    solma: { opacity: e },
  }[kind];
  return (
    <LookContext.Provider value={look}><AbsoluteFill style={move}>
      {s.map ? <RouteMap s={s} frames={frames} accent={accent} hook={showHook} /> : s.visual === "gorsel" && s.asset ? <Drawn s={s} index={index} frames={frames} />
        : clips ? <Clips s={s} index={index} frames={frames} dim={!picture} /> : <Backdrop s={sf} accent={accent} index={index} />}
      {s.map || showHook ? null : picture ? <Title s={s} /> : <LookContext.Provider value={{ ...look, over: clips, num: palette?.number ? mark : undefined }}>{React.createElement(GRAPHICS[s.visual], { s, ink, mark })}</LookContext.Provider>}
      {showHook ? <Hook text={hook} accent={accent} low={s.title_low} /> : null}
      {source ? <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, bottom: SOURCE.bottom, textAlign: "center", lineHeight: SOURCE.line, textWrap: "balance", fontFamily: "'Instrument Sans Variable', sans-serif", fontWeight: 600, fontSize: SOURCE.size, color: clips || picture ? "#fff" : sf.ink, textShadow: clips || picture ? "0 2px 12px #000" : undefined, opacity: interpolate(f, [8, 18], [0, 1], clamp) }}>{source}</div> : null}
    </AbsoluteFill></LookContext.Provider>
  );
};

export const Short: React.FC<ShortProps> = ({ scenes, hook, accent: own, theme, seed, palette, source }) => {
  const { durationInFrames } = useVideoConfig();
  const f = useCurrentFrame();
  const accent = palette?.accent ?? palette?.number ?? own, ground = palette?.background;
  const look = React.useMemo(() => ({ ...LOOKS[theme], theme, foot: 640, mute: Boolean(palette?.mute), ...(ground && lum(ground) < 0.06 ? { dark: ground } : {}) }), [theme, palette?.mute, ground]);
  return (
    <LookContext.Provider value={look}>
      <AbsoluteFill style={{ background: look.dark }}>
        {scenes.map((s, i) => {
          // Giriş geçişinin altında önceki sahne birkaç kare daha görünür kalır.
          const last = i === scenes.length - 1, frames = s.frames + (last ? 0 : ENTER);
          return (
            <Sequence key={i} from={s.from} durationInFrames={frames}>
              <SceneView s={s} index={i} frames={frames} accent={accent} palette={palette} hook={hook} seed={seed} source={last ? source : ""} />
            </Sequence>
          );
        })}
        {/* Ses görüntüden ayrı durur: sahne istenen saniyede değişirken cümle birkaç kare daha sürebilir. */}
        {scenes.map((s, i) => (
          <Sequence key={`ses-${i}`} from={s.voice} durationInFrames={Math.max(1, (scenes[i + 1]?.voice ?? durationInFrames) - s.voice)}>
            <Caption scene={s} accent={accent} s={s.asset || s.clips?.length ? null : surface(theme, accent, i, palette)} />
            <Audio src={s.audio} />
          </Sequence>
        ))}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 12, background: look.dark }}><div style={{ height: 12, width: `${(f / durationInFrames) * 100}%`, background: accent }} /></div>
      </AbsoluteFill>
    </LookContext.Provider>
  );
};

/** Harita zemini: çizim bir kez resme çevrilir. */
export const Ground: React.FC<{ src: string } & Record<string, unknown>> = ({ src }) => <AbsoluteFill>{src ? <Img src={src} style={{ width: 1080, height: 1920 }} /> : null}</AbsoluteFill>;
