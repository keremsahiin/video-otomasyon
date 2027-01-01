import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chartOf, shotCount } from "../src/core/timing";
import { bare, carry } from "../src/pipeline/script";
import { agree, mark, sameWords } from "../src/pipeline/team";
import { VOICES, aloud, bestReading, squeeze } from "../src/providers/voice";
import { AT_ONCE } from "../src/providers/claude";
import { type Scene, type Script, type Team, type TeamNote, draftNo } from "../src/core/types";

const scene = (narration: string, o: Partial<Scene> = {}): Scene => ({ narration, visual: "stok", headline: "", number_value: null, number_prefix: "", number_suffix: "", items: [], search_query: "sea", image_prompt: "", shots: [{ search: "waves", show: "waves" }], ...o }) as Scene;
const script = (scenes: Scene[], o: Partial<Script> = {}): Script => ({ title: "t", hook: "h", scenes, description: "", hashtags: [], x_text: "", sources: [], ...o }) as Script;
const say = { text: "Bir, iki.", speed: 1.05, respell: [] }, cut = { enter: "perde", pace: "hizli" } as const;

test("iki denetçi: biri eksik derse eksik, biri kanıt bulduysa karşılandı, ikisi de anlayamadıysa belirsiz", () => {
  const r = (no: number, state: "karsilandi" | "eksik" | "belirsiz", note = "") => ({ no, state, note, to: null, fix: "", scene: 0 });
  const out = agree(["a", "b", "c", "d"], [[r(1, "karsilandi"), r(2, "belirsiz", "x"), r(3, "belirsiz", "y")], [r(1, "eksik", "yok"), r(2, "karsilandi"), r(3, "belirsiz", "z")]]);
  assert.deepEqual(out.map((x) => [x.ok, x.state ?? null, x.note]), [[false, null, "yok"], [true, null, ""], [false, "belirsiz", "y"], [false, "belirsiz", "Denetlenemedi"]]);
});
test("yönetmen yalnız noktalamayı değiştirebilir", () => {
  assert.ok(sameWords("Peki, ya sonra... 1923'te?", "Peki ya sonra 1923'te?")); assert.ok(!sameWords("Peki ya sonra ne oldu?", "Peki ya sonra?"));
});
test("okunuş: sayı yazıya çevrilir, yabancı kelime eki korunarak okunduğu gibi yazılır", () => {
  assert.equal(aloud({ text: "Bayern'in 5 kupası", say: { text: "Bayern'in... 5 kupası", speed: 1, respell: [{ word: "Bayern", as: "bayırn" }] } }), "bayırn'in... beş kupası");
  assert.equal(aloud({ text: "3 gol" }), "üç gol");
});
test("okumalardan önce doğru, sonra canlı ve sesin kendi perdesinde olanı seçilir", () => {
  const read = (wav: string, heard: string, pitch: number, range: number) => ({ wav, heard, words: [], pitch, range }) as any;
  const text = "Üç kalbi var onun";
  assert.equal(bestReading(text, [read("a", "Üç kalbi var onun", 93, 2), read("b", "Üç kalbi var onun", 93, 4), read("c", "Uçak halı onun", 93, 5)], 93).wav, "b");
  assert.equal(bestReading(text, [read("a", text, 93, 3), read("b", text, 140, 3.5)], 93).wav, "a");
  assert.equal(Object.keys(VOICES).length, 10);
});
test("senarist ekibin iç kararlarını görmez; dokunmadığı sahnelerin kararı korunur", () => {
  const old = script([scene("Bir iki.", { say, cut, take: 2, shots: [{ search: "waves", show: "waves", take: 1 }] }), scene("Üç dört.", { say, cut, search_query: "ship", shots: [{ search: "ship", show: "ship", take: 3 }] })], { voice: "M2" });
  const seen = JSON.stringify(bare(old)); for (const k of ['"say"', '"cut"', '"take"', '"voice"']) assert.ok(!seen.includes(k), k);
  const next = carry(old, script([scene("Bir iki."), scene("Yeni cümle.", { search_query: "ship", shots: [{ search: "ship", show: "ship" }] })]));
  assert.equal(next.voice, "M2"); assert.deepEqual([next.scenes[0].say, next.scenes[0].cut, next.scenes[0].take, next.scenes[0].shots![0].take], [say, cut, 2, 1]);
  assert.equal(next.scenes[1].say, undefined, "yeni metnin okunuşu yeniden kararlaştırılır"); assert.deepEqual(next.scenes[1].cut, cut); assert.equal(next.scenes[1].shots![0].take, 3);
  const plain = script([scene("Bir iki.")]); assert.deepEqual(carry(plain, script([scene("Başka.")])), script([scene("Başka.")]), "ekipsiz senaryo olduğu gibi kalır");
});
test("kurgucunun kararı: görüntü hızı ve grafik biçimi", () => {
  assert.deepEqual([shotCount(240, "hizli"), shotCount(240), shotCount(240, "sakin"), shotCount(30, "hizli")], [4, 3, 2, 1]);
  const items = (n: number) => Array.from({ length: n }, () => ({ display: "1", label: "a", value: 1 }));
  assert.deepEqual([chartOf({ items: items(4) }), chartOf({ items: items(5) }), chartOf({ items: items(5), cut: { ...cut, chart: "sutun" } as any }), chartOf({ items: items(3), cut: { ...cut, chart: "cubuk" } as any })], ["sutun", "cubuk", "sutun", "cubuk"]);
});
test("taslak numarası ve yapıldı işareti", () => {
  const n: TeamNote = { by: "denetci1", to: "ses", scene: 1, issue: "x", fix: "y", serious: true }, other = { ...n, by: "izleyici" as const };
  const t: Team = { plan: null, todo: [], from: 1, changing: true, best: null, drafts: [{ no: 0, kind: "istek", score: null, missing: 0, notes: [n] }, { no: 1, kind: "kurgu", score: 7, missing: 1, notes: [n, other] }] };
  assert.equal(draftNo(t), 2); const d = mark(t.drafts, 1, [{ ...n, fix: "uyarı eklendi" }], () => true); assert.deepEqual(d[1].notes.map((x) => x.done), [true, undefined]); assert.equal(d[0].notes[0].done, undefined);
  assert.equal(AT_ONCE, 4);
});
test("sığmayan ses baştan okunmadan kısaltılır, kelime zamanları birlikte kayar", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ses-")), file = path.join(dir, "ses-a.wav");
  try {
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=f=120:r=44100", "-t", "3.3", file]);
    const out = await squeeze({ file, heard: "bir iki", duration: 3.3, pitch: 120, words: [{ text: "bir", start: 0, end: 1.1 }, { text: "iki", start: 1.1, end: 3.3 }] }, 1.1);
    assert.ok(Math.abs(out.duration - 3) < 0.06, String(out.duration)); assert.ok(Math.abs(out.words[1].start - 1) < 1e-9); assert.equal(out.pitch, 120); assert.ok(fs.existsSync(file));
    assert.equal((await squeeze({ file, heard: "", duration: 3.3, words: [] }, 1.1)).file, out.file);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
