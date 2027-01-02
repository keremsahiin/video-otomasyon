import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ekip } from "./ekip";

// Tam ekibin zor turları: kötüleşen düzeltme, dördüncü taslak, eşitlik, dolan Claude hakkı ve yarıda kesilen üretim.
const e = await ekip("ekip-tur"), { one, until, toast, go, btn, calls, get, order, ready, cuts } = e;
test.after(() => e.close());

test("1. düzeltme videoyu kötüleştirirse en iyi taslak gelir; eksik kalırsa dördüncü taslak yapılır", async () => {
  const a = await order("KOTU ahtapot\n- Kalp görünsün"); await ready(a);
  const v = get(a); assert.deepEqual(cuts(v).map((d: any) => d.missing), [1, 2, 2], "iki denetçinin aynı kusuru bir kez sayılır"); assert.equal(v.team.drafts.length, 4); assert.equal(v.team.best, 2); assert.match(v.script.scenes[1].narration, /Düzeltilmiş 1/);
  assert.ok(v.notes.some((n: string) => n.includes("en iyi hâli korundu")));
  assert.ok(cuts(v)[0].notes.every((n: any) => n.done !== true), "geri alınan düzeltme yapıldı görünmez"); assert.ok(cuts(v)[2].notes.every((n: any) => n.done === undefined));
  const b = await order("EKSİK ahtapot\n- Kalp görünsün"); await ready(b);
  const w = get(b); assert.equal(w.team.drafts.length, 4); assert.equal(w.team.best, 4); assert.ok(w.review.requirements.every((r: any) => r.ok));
});
test("2. kusur eşitse izleyicinin daha çok beğendiği taslak gelir", async () => {
  const a = await order("BERABER ahtapot\n- Kalp görünsün"); await ready(a);
  const v = get(a); assert.equal(v.team.drafts.length, 4); assert.deepEqual(cuts(v).map((d: any) => [d.score, d.missing]), [[7, 1], [5, 1], [5, 1]]); assert.equal(v.team.best, 2);
});
test("3. Claude hakkı incelemede dolarsa video bekler, kaldığı yerden sürer; yarıda kesilen üretim toplantıyı yinelemez", async () => {
  const meetings = calls("summary,tasks,research,look").length;
  fs.writeFileSync(path.join(e.dir, "kota"), "");
  const a = await order("Mürekkep balığı");
  await until("kağıt", () => JSON.parse(one("SELECT team FROM videos WHERE id = ?", a).team ?? "null")?.drafts.length === 1, 300);
  await e.stopWorker("SIGKILL"); e.startWorker();
  await until("bekliyor", () => /kullanım sınırı/.test(one("SELECT error FROM videos WHERE id = ?", a).error ?? ""), 500);
  assert.equal(get(a).team.drafts.length, 1, "izlenmeyen kurgu taslak sayılmaz");
  fs.rmSync(path.join(e.dir, "kota")); await go(`/onay?v=${a}`); await go(`/videolar/${a}`); await btn("Şimdi dene").click(); await toast("yeniden sıraya");
  await ready(a); assert.equal(get(a).team.drafts.length, 3); assert.equal(calls("summary,tasks,research,look").length, meetings + 1);
});
test("4. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors, []));
