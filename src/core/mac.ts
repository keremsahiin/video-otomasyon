import { atomic, db, setSetting, setting } from "./db";

const SEEN = "mac_nabiz", LATE = 30_000;
/** Yardımcı 5 saniyede bir uğrar; uğramıyorsa kurulu değildir veya durmuştur. */
export const helperAlive = () => Date.now() - Number(setting(SEEN) ?? 0) < LATE;
export const autostartOn = () => setting("baslangic") === "1";

/** Üretim sürerken, sırada video varken veya yarım saat içinde paylaşım varken Mac uyumasın. */
export function keepAwake(): boolean {
  if (setting("uyanik") === "0") return false;
  const soon = new Date(Date.now() + 30 * 60_000).toISOString();
  return Boolean(db().prepare(`SELECT 1 WHERE EXISTS (SELECT 1 FROM videos WHERE status = 'uretiliyor' OR (status = 'sirada' AND (retry_at IS NULL OR retry_at < ?)))
    OR EXISTS (SELECT 1 FROM series WHERE plan = 'bekliyor') OR EXISTS (SELECT 1 FROM posts WHERE status IN ('bekliyor', 'gonderiliyor') AND scheduled_at < ?)`).get(soon, soon));
}
const line = (s: string) => s.replace(/[\t\r\n]+/g, " ").trim().slice(0, 200);
/** Yardımcıya verilen yanıt: her satır bir iş. Alınan bildirim bir daha verilmez; bir saatten eskisi gösterilmez. */
export function helperReport(): string {
  setSetting(SEEN, String(Date.now()));
  const fresh = atomic(() => {
    const l = db().prepare("SELECT title, text, at FROM notices ORDER BY id").all() as { title: string; text: string; at: string }[];
    if (l.length) db().prepare("DELETE FROM notices").run();
    return l.filter((n) => Date.now() - new Date(n.at).getTime() < 3600_000);
  });
  return [`uyanik\t${Number(keepAwake())}`, `baslangic\t${Number(autostartOn())}`, ...fresh.map((n) => `bildirim\t${line(n.title)}\t${line(n.text)}`)].join("\n") + "\n";
}
