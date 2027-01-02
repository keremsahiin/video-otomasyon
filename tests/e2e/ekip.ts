import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { inspect } from "./gorunum";
import { setup } from "./setup";

/** Tam ekip testlerinin ortak yardımcıları: gerçek panel, işçi, ses ve kurgu; taklit Claude ve stok siteleri. */
export async function ekip(name: string) {
  const e = await setup(name, { team: true }), { page, one, until, toast, db, BASE } = e;
  const go = (p: string) => page.goto(BASE + p), btn = (n: string) => page.getByRole("button", { name: n, exact: true });
  const calls = (keys: string) => e.lines("cagrilar.jsonl").map((l) => JSON.parse(l)).filter((c) => c.claude?.split(",").sort().join() === keys.split(",").sort().join());
  const writes = () => e.lines("cagrilar.jsonl").filter((l) => JSON.parse(l).claude?.includes("hook")).length;
  const get = (id: number) => { const v = one("SELECT * FROM videos WHERE id = ?", id); return { ...v, script: JSON.parse(v.script), team: JSON.parse(v.team ?? "null"), notes: JSON.parse(v.notes), review: JSON.parse(v.review ?? "null") }; };
  const order = async (text: string) => {
    await go(`/konu/${topicId}`); await page.getByLabel("Ne üretelim?").fill(text); await btn("Üret").click(); await toast("İstek alındı");
    return (await until("plan", () => one("SELECT id FROM videos WHERE topic LIKE ?", `%${text.split("\n")[0]}%`), 20)).id as number;
  };
  const ready = (id: number) => until(`video ${id}`, () => { const v = one("SELECT status, error FROM videos WHERE id = ?", id); assert.ok(v.status !== "hata", v.error); return v.status === "onay_bekliyor"; }, 1800);
  const cuts = (v: any) => v.team.drafts.filter((d: any) => d.kind === "kurgu");
  db.prepare("INSERT INTO topics (channel_id, name) VALUES (1, 'Deniz')").run();
  const topicId = one("SELECT max(id) i FROM topics").i as number;
  db.prepare("UPDATE channels SET min_seconds = 10, max_seconds = 20, styles = '[\"grafik\",\"stok\"]'").run();
  fs.writeFileSync(path.join(e.dir, ".env"), "PEXELS_API_KEY=pexels-test\n");
  e.startWorker();
  const look = async (name: string) => {
    for (const [scheme, width] of [["light", 1280], ["dark", 1280], ["light", 390], ["dark", 390]] as const) {
      await page.emulateMedia({ colorScheme: scheme }); await page.setViewportSize({ width, height: 1000 }); await page.waitForTimeout(150);
      if (process.env.E2E_RESIM) await page.screenshot({ path: path.join(process.env.E2E_RESIM, `${name}-${scheme}-${width}.png`), fullPage: true });
      assert.deepEqual(await inspect(page), [], `${name} ${scheme} ${width}`);
    }
    await page.emulateMedia({ colorScheme: "light" }); await page.setViewportSize({ width: 1280, height: 1000 });
  };
  /** Geçmişte adı tam uyan taslağın başlığını açar. */
  const turn = async (title: string) => { const t = page.locator(".turn", { has: page.getByRole("heading", { name: title, exact: true }) }); if (await t.getAttribute("open") === null) await t.locator("summary").first().click(); return t; };
  const runs = (id: number) => db.prepare("SELECT * FROM agent_runs WHERE video_id = ? ORDER BY id").all(id) as any[], status = (id: number) => one("SELECT status FROM videos WHERE id = ?", id).status;
  return { ...e, go, btn, calls, writes, get, order, ready, cuts, look, turn, runs, status };
}
