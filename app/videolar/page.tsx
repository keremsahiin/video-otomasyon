import Form from "next/form";
import Link from "next/link";
import { channels, library, tagCounts, topics } from "@/src/core/db";
import { STATUSES } from "@/src/core/types";
import { AutoSelect } from "../client";
import { STATUS, n } from "../lib";
import { Pager, pageOf } from "../pager";
import { Tiles } from "../parts";

const SIZE = 60;
type Query = { ara?: string; konu?: string; durum?: string; etiket?: string; sayfa?: string };
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const raw = await searchParams, all = topics(), chs = channels();
  const q = String(raw.ara ?? "").trim().slice(0, 100), topic = all.find((t) => String(t.id) === raw.konu), status = STATUSES.find((s) => s === raw.durum), tags = tagCounts(topic?.id), tag = raw.etiket;
  const filter = { q, topic: topic?.id, status, tag }, on = Boolean(q || topic || status || tag);
  const { page, last } = pageOf(raw.sayfa, library(filter, 0).total, SIZE), { rows, total } = library(filter, SIZE, (page - 1) * SIZE);
  const href = (p: number) => `/videolar?${new URLSearchParams({ ...(q ? { ara: q } : {}), ...(topic ? { konu: String(topic.id) } : {}), ...(status ? { durum: status } : {}), ...(tag ? { etiket: tag } : {}), sayfa: String(p) })}`;
  return (<>
    <h1>Tüm videolar</h1>
    <Form action="/videolar" className="filters" key={`${q}|${topic?.id}|${status}|${tag}`}>
      <input name="ara" type="search" defaultValue={q} aria-label="Videolarda ara" placeholder="Başlık, konu veya etiket ara" />
      <AutoSelect name="konu" aria-label="Konu" defaultValue={topic?.id ?? ""}><option value="">Tüm konular</option>{all.map((t) => <option key={t.id} value={t.id}>{chs.length > 1 ? `${chs.find((c) => c.id === t.channel_id)?.name}: ` : ""}{t.name}</option>)}</AutoSelect>
      <AutoSelect name="durum" aria-label="Durum" defaultValue={status ?? ""}><option value="">Tüm durumlar</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}</AutoSelect>
      <AutoSelect name="etiket" aria-label="Etiket" defaultValue={tag ?? ""}><option value="">Tüm etiketler</option>{tag && !tags.some((t) => t.tag === tag) ? <option value={tag}>{tag}</option> : null}{tags.map((t) => <option key={t.tag} value={t.tag}>{t.tag} ({t.n})</option>)}</AutoSelect>
      <button>Ara</button>
      {on ? <Link href="/videolar">Temizle</Link> : null}
    </Form>
    {rows.length ? <><p className="soft small">{n(total)} video</p><Tiles list={rows} /><Pager page={page} last={last} href={href} /></>
      : <p className="soft">{on ? "Bu seçime uyan video yok." : "Henüz video yok. Ana sayfadan ilk videoyu üretebilirsiniz."}</p>}
  </>);
}
