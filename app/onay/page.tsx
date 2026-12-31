import { videos } from "@/src/core/db";
import { Review } from "../review";
export default function Page() {
  const list = videos("onay_bekliyor", 1000).reverse();
  return (<><h1>Onay kuyruğu</h1>{list.length ? list.map((v) => <Review key={v.id} v={v} />) : <p className="soft">Onay bekleyen video yok. Yeni videolar hazır oldukça burada sıralanır.</p>}</>);
}
