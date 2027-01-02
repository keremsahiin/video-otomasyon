/** Aynı anda en çok `places` iş yürür, kalanlar geliş sırasıyla girer. Beklerken kesilen iş sıradan çıkar. */
export class Gate {
  private busy = 0;
  private line: (() => void)[] = [];
  constructor(readonly places: number) {}
  async run<T>(job: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    signal?.throwIfAborted();
    if (this.busy < this.places) this.busy++;
    else await new Promise<void>((ok, no) => {
      const leave = () => { this.line.splice(this.line.indexOf(enter), 1); no(signal!.reason); };
      const enter = () => { signal?.removeEventListener("abort", leave); ok(); };
      this.line.push(enter);
      signal?.addEventListener("abort", leave, { once: true });
    });
    // Sıradaki varsa yer ona geçer, sayı değişmez.
    try { return await job(); } finally { const next = this.line.shift(); if (next) next(); else this.busy--; }
  }
}
/** Seslendirme ve kurgu işlemciyi ve belleği doldurur; bütün videolar arasında teker teker yapılır. */
export const HEAVY = new Gate(1);
/** Codex girişi tek dosyada durur; iki oturum birlikte yenilerse giriş bozulabilir. */
export const DRAWING = new Gate(1);
/** Konusunu sistemin seçtiği iki video aynı konuyu seçmesin. */
export const TOPIC = new Gate(1);
