import { setSetting, setting } from "./db";
import { run } from "./run";

/** Mac bildirimi. Aynı bildirim bir saat içinde tekrarlanmaz; başarısız olursa iş durmaz. */
export async function notify(title: string, text: string) {
  if (process.platform !== "darwin" || setting("bildirim") === "0") return;
  const key = `bildirim:${title}:${text}`;
  if (setting("son_bildirim") === key && Date.now() - Number(setting("son_bildirim_zamani") ?? 0) < 3600_000) return;
  setSetting("son_bildirim", key);
  setSetting("son_bildirim_zamani", String(Date.now()));
  // Metin komutun içine yazılmaz, parametre olarak verilir; tırnak ve özel karakterler komut sayılmaz.
  await run(process.env.OTOMASYON_OSASCRIPT ?? "osascript", [
    "-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)", "-e", "end run", title, text.slice(0, 200),
  ], { timeoutMs: 10_000 }).catch(() => {});
}
