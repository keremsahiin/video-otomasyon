import Link from "next/link";
export default function NotFound() {
  return <><h1>Sayfa bulunamadı</h1><p className="soft">Bu adreste bir sayfa veya video yok.</p><Link className="btn main" href="/">Ana sayfaya dön</Link></>;
}
