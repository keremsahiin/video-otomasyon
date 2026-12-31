import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, random, useCurrentFrame } from "remotion";
import { FPS } from "../src/core/timing";
import type { Air, Camera, Layer, LayerMotion, TimedScene } from "../src/core/types";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const CAMERA_TURN: Camera[] = ["yaklas", "sag", "uzaklas", "sol", "yukari"];
/** Kaydırma, büyütmenin açtığı paydan az olmalı ki kenarda boşluk görünmesin. */
const cameraAt = (c: Camera, p: number) => ({
  yaklas: { scale: 1.05 + p * 0.17, x: 0, y: p * -14 }, uzaklas: { scale: 1.22 - p * 0.17, x: 0, y: (1 - p) * -14 },
  sag: { scale: 1.17, x: 62 - p * 124, y: 0 }, sol: { scale: 1.17, x: -62 + p * 124, y: 0 }, yukari: { scale: 1.17, x: 0, y: -90 + p * 180 },
})[c];

const COUNT: Record<Air, number> = { yok: 0, toz: 34, yagmur: 70, kar: 54, kivilcim: 40, sis: 4 };
/** Ortam parçacıkları. `near`: nesnenin önünden geçen büyük ve hızlı olanlar, derinlik hissi verir. */
const AirLayer: React.FC<{ air: Air; seed: string; near: boolean }> = ({ air, seed, near }) => {
  const t = useCurrentFrame() / FPS, k = near ? 1.7 : 1;
  const r = (i: number, n: string) => random(`${seed}-${near}-${i}-${n}`);
  if (air === "yok") return null;
  if (air === "sis") return <>{Array.from({ length: near ? 1 : 3 }, (_, i) => {
    const w = 1500 + r(i, "w") * 700, x = -500 + r(i, "x") * 700 + (r(i, "d") > 0.5 ? 1 : -1) * t * (26 + r(i, "v") * 30) * k;
    return <div key={i} style={{ position: "absolute", left: x, top: 760 + r(i, "y") * 700, width: w, height: w * 0.42, background: `radial-gradient(closest-side, rgba(225,232,240,${near ? 0.34 : 0.46}), rgba(225,232,240,0))` }} />;
  })}</>;
  return <>{Array.from({ length: Math.round(COUNT[air] * (near ? 0.3 : 1)) }, (_, i) => {
    const s = (0.5 + r(i, "s")) * k, x0 = r(i, "x") * 1080, y0 = r(i, "y") * 2100, wave = Math.sin(t * (0.7 + r(i, "f")) + r(i, "a") * 6.28);
    const speed = { toz: -26, yagmur: 2300, kar: 150, kivilcim: -300 }[air] * (0.7 + r(i, "v") * 0.6) * k;
    const y = (((y0 + speed * t) % 2100) + 2100) % 2100 - 90;
    const x = x0 + wave * { toz: 24, yagmur: 0, kar: 42, kivilcim: 34 }[air] + (air === "yagmur" ? (y - 960) * -0.1 : 0);
    const glow = 0.45 + 0.4 * Math.sin(t * (2 + r(i, "g") * 5) + i);
    const look: React.CSSProperties = air === "yagmur"
      ? { width: 2.4 * s, height: 95 * s, background: "linear-gradient(180deg, rgba(220,232,255,0), rgba(220,232,255,.5))", transform: "rotate(5.7deg)" }
      : air === "kivilcim"
        ? { width: 7 * s, height: 11 * s, borderRadius: 9, background: "#FFB347", boxShadow: "0 0 14px 3px rgba(255,120,20,.75)", opacity: glow }
        : { width: (air === "kar" ? 11 : 7) * s, height: (air === "kar" ? 11 : 7) * s, borderRadius: 99, background: air === "kar" ? "rgba(255,255,255,.85)" : "rgba(255,240,205,.8)", opacity: air === "kar" ? 0.85 : glow };
    return <div key={i} style={{ position: "absolute", left: x, top: y, ...look }} />;
  })}</>;
};

/** Nesne yazı bandı ile altyazı arasında durur; altından kesik nesne ekranın altına oturur. */
const place = (l: Layer, first: boolean, titled: boolean) => {
  // Açılış yazısı iki satır ve büyüktür; nesne onun altında kalacak kadar küçülür.
  const [maxW, maxH] = l.bottom ? [1000, first ? 1080 : 1180] : first ? [700, 600] : titled ? [740, 680] : [860, 800];
  const k = Math.min(maxW / l.w, maxH / l.h);
  return { w: l.w * k, h: l.h * k, cx: 540, cy: l.bottom ? 1950 - (l.h * k) / 2 : first ? 985 : titled ? 925 : 890 };
};
const Subject: React.FC<{ l: Layer; motion: LayerMotion; p: number; cam: { x: number; y: number }; first: boolean; titled: boolean }> = ({ l, motion, p, cam, first, titled }) => {
  const f = useCurrentFrame(), t = f / FPS, b = place(l, first, titled);
  // İlk sahnede nesne ilk karede yerindedir: akışta görünen ilk kare boş kalmasın.
  const enter = first ? 1 : interpolate(f, [2, 22], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.3)) });
  const slow = Easing.inOut(Easing.sin)(p), drift = l.bottom ? 0 : Math.sin(t * 1.5) * 16;
  const m = {
    salin: { s: 0.98 + slow * 0.07, x: Math.sin(t * 0.9) * 14, y: drift, r: Math.sin(t * 1.1) * 1.8 },
    yaklas: { s: 0.8 + slow * 0.36, x: 0, y: drift + (l.bottom ? 0 : slow * 26), r: Math.sin(t) * 1.2 },
    yuksel: { s: 0.96 + slow * 0.05, x: 0, y: l.bottom ? 120 - slow * 120 : first || titled ? 80 - slow * 110 : 130 - slow * 210, r: Math.sin(t) },
    sagdan: { s: 1, x: 170 - slow * 250, y: drift, r: 2.4 - slow * 4 },
    soldan: { s: 1, x: -170 + slow * 250, y: drift, r: -2.4 + slow * 4 },
    don: { s: 0.84 + slow * 0.26, x: Math.sin(t * 1.3) * 26, y: l.bottom ? 0 : (first || titled ? 30 : 60) - Math.sin(p * Math.PI) * (first || titled ? 70 : 170), r: l.bottom ? 0 : t * 34 },
  }[motion];
  const s = m.s * (0.72 + 0.28 * enter);
  // Altta duran nesne aşağıdan büyür; yoksa büyürken ekranın altıyla arasında boşluk açılır.
  return <Img src={l.file} style={{ position: "absolute", left: b.cx - b.w / 2, top: b.cy - b.h / 2, width: b.w, height: b.h, opacity: Math.min(1, enter * 1.6), transformOrigin: l.bottom ? "50% 100%" : "50% 50%", transform: `translate(${m.x - cam.x * 0.55}px, ${m.y - (l.bottom ? 0 : cam.y * 0.4)}px) rotate(${l.bottom ? m.r * 0.4 : m.r}deg) scale(${s})`, filter: "drop-shadow(0 34px 34px rgba(0,0,0,.42))" }} />;
};

/** Yapay zekanın çizdiği sahne: kamera, ortam ve öndeki nesne ayrı hızlarda hareket eder. */
export const Living: React.FC<{ s: TimedScene; index: number; frames: number; tone?: string }> = ({ s, index, frames, tone }) => {
  const p = Math.min(1, useCurrentFrame() / frames), seed = `${index}-${s.image_prompt.length}`;
  const cam = cameraAt(s.camera ?? CAMERA_TURN[index % CAMERA_TURN.length], Easing.inOut(Easing.sin)(p)), air = s.air ?? "yok";
  return (
    <AbsoluteFill style={{ filter: tone }}>
      <Img src={s.asset!} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.scale})` }} />
      <AirLayer air={air} seed={seed} near={false} />
      {s.layer ? <Subject l={s.layer} motion={s.layer_motion ?? "salin"} p={p} cam={cam} first={index === 0} titled={Boolean(s.headline)} /> : null}
      <AirLayer air={air} seed={seed} near />
    </AbsoluteFill>
  );
};
