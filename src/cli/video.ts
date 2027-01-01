/** Tek video üretir: pnpm video "konu" (konu boşsa Claude seçer) */
import { channels, createVideo, log, topics, updateVideo, video } from "../core/db";
import { videoDir } from "../core/paths";
import { Halt, producing } from "../core/trace";
import { produce } from "../pipeline/produce";

const id = createVideo(topics(channels()[0].id)[0].id, process.argv.slice(2).join(" ").trim());
updateVideo(id, { status: "uretiliyor", attempts: 1 });
const t = Date.now();
try {
  await producing(id, () => produce(id));
  const v = video(id)!;
  console.log(`\n${v.title}\n${videoDir(id)}/${v.file}\nÜretim süresi: ${((Date.now() - t) / 60000).toFixed(1)} dk`);
  for (const n of v.notes) console.log(`- ${n}`);
  process.exit(0);
} catch (e) {
  if (e instanceof Halt) { updateVideo(id, { status: e.status, hold: null }); console.log("Üretim durdu. Panelden sürdürebilirsiniz."); process.exit(0); }
  updateVideo(id, { status: "hata", error: (e as Error).message });
  log("hata", (e as Error).message, id);
  process.exit(1);
}
