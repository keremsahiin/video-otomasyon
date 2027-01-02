import Link from "next/link";
import { notFound } from "next/navigation";
import { video } from "@/src/core/db";
import { runs } from "@/src/core/crew";
import { Cards, History, Hold, Notes, PlanForm } from "../../../crew";
import { Chat } from "../../../chat";
import { label } from "../../../lib";
import { Badge, Place, Progress } from "../../../parts";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, v = /^\d+$/.test(id) ? video(Number(id)) : null;
  if (!v) notFound();
  const list = runs(v.id);
  return (<>
    <header className="head"><Place v={v} /><h1>{label(v)}</h1>
      <div className="row"><Badge v={v} />{v.status === "uretiliyor" ? <Progress v={v} /> : null}<span className="grow" /><Hold v={v} /><Link className="btn" href={`/videolar/${v.id}`}>Videoya dön</Link></div>
      {v.error ? <p className="bad" style={{ marginTop: 10 }}>{v.error}</p> : null}</header>
    <PlanForm v={v} />
    <Cards v={v} list={list} />
    <div id="sohbet"><Chat v={v} /></div>
    <Notes v={v} />
    <History v={v} list={list} />
  </>);
}
