import { db, now, setSetting, setting } from "./db";

/** Mac bildirimi. Sistem Docker'da çalıştığı için bildirimi kendisi gösteremez; sıraya yazar, Mac yardımcısı alıp gösterir.
 *  Aynı bildirim bir saat içinde tekrarlanmaz. */
export async function notify(title: string, text: string) {
  if (setting("bildirim") === "0") return;
  const key = `bildirim:${title}:${text}`;
  if (setting("son_bildirim") === key && Date.now() - Number(setting("son_bildirim_zamani") ?? 0) < 3600_000) return;
  setSetting("son_bildirim", key);
  setSetting("son_bildirim_zamani", String(Date.now()));
  db().prepare("INSERT INTO notices (title, text, at) VALUES (?, ?, ?)").run(title, text, now());
}
