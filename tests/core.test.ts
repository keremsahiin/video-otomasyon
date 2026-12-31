import assert from "node:assert/strict";
import test from "node:test";
import { similarity, spoken } from "../src/core/turkish";
import { alignWords } from "../src/providers/voice";
import { nextSlot } from "../src/publish/schedule";
import { oauth1Header } from "../src/publish/oauth1";

test("sayılar Türkçe okunur", () => {
  for (const [a, b] of [
    ["1923'te", "bin dokuz yüz yirmi üçte"], ["%35'i", "yüzde otuz beşi"], ["1.500 kilo", "bin beş yüz kilo"], ["3,05", "üç virgül sıfır beş"],
    ["2.000.000", "iki milyon"], ["100", "yüz"], ["0", "sıfır"], ["10-15", "on on beş"], ["2024.", "iki bin yirmi dört."], ["-7", "eksi yedi"], ["1.234.567,8", "bir milyon iki yüz otuz dört bin beş yüz altmış yedi virgül sekiz"],
  ]) assert.equal(spoken(a), b);
});
test("benzerlik rakam ve yazıyı eş sayar, farklı metni ayırır", () => {
  assert.equal(similarity("1923 yılında.", "Bin dokuz yüz yirmi üç yılında"), 1);
  assert.ok(similarity("Ahtapotun üç kalbi var", "Bugün hava çok güzel oldu") < 0.5);
});
test("kelime zamanları artar ve eşleşmeyen sayı aradaki boşluğa oturur", () => {
  const w = alignWords("Yıl 1923 çok önemli", [["Yıl", 0, 0.3], ["bin", 0.4, 0.6], ["dokuzyüz", 0.6, 1.2], ["çok", 1.5, 1.8], ["önemli", 1.8, 2.2]], 2.3);
  assert.deepEqual(w.map((x) => x.text), ["Yıl", "1923", "çok", "önemli"]);
  assert.deepEqual([w[1].start, w[1].end], [0.3, 1.5]);
  for (let i = 1; i < w.length; i++) assert.ok(w[i].start >= w[i - 1].start);
  assert.equal(alignWords("Hiç duyulmadı bu", [], 3).at(-1)!.end, 3);
});
test("yayın saatleri aralığa dağılır, dolu saat atlanır", () => {
  const ch = { publish_start: "10:00", publish_end: "22:00", daily_count: 3 };
  const from = new Date(2027, 0, 5, 9, 0);
  const a = nextSlot(ch, [], from), b = nextSlot(ch, [a.toISOString()], from), c = nextSlot(ch, [a, b].map((d) => d.toISOString()), from);
  assert.deepEqual([a, b, c].map((d) => d.getHours()), [12, 16, 20]);
  assert.equal(nextSlot(ch, [a, b, c].map((d) => d.toISOString()), from).getDate(), 6);
  assert.equal(nextSlot(ch, [], new Date(2027, 0, 5, 23, 0)).getDate(), 6);
});
test("OAuth 1.0a imzası X belgelerindeki örnekle aynı", () => {
  const h = oauth1Header("POST", "https://api.twitter.com/1.1/statuses/update.json?include_entities=true",
    { key: "xvz1evFS4wEEPTGEFPHBog", secret: "kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw", token: "370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb", tokenSecret: "LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE" },
    { nonce: "kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg", timestamp: "1318622958" }, { status: "Hello Ladies + Gentlemen, a signed OAuth request!" });
  assert.match(h, /oauth_signature="hCtSmYh%2BiHYC/);
});
