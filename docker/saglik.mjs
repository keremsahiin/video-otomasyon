// Konteyner sağlık denetimi: panel yanıt veriyor mu, işçi son 30 saniyede çalışma işareti bıraktı mı?
import { DatabaseSync } from "node:sqlite";

if (process.argv[2] === "panel") {
  const r = await fetch("http://127.0.0.1:4300/icon.svg", { signal: AbortSignal.timeout(4000) });
  process.exit(r.ok ? 0 : 1);
}
const at = new DatabaseSync(`${process.env.OTOMASYON_DB}/otomasyon.db`, { readOnly: true, timeout: 3000 }).prepare("SELECT value FROM settings WHERE key = 'isci_nabiz'").get()?.value;
process.exit(Date.now() - new Date(at ?? 0).getTime() < 30_000 ? 0 : 1);
