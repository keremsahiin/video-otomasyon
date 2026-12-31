import Link from "next/link";
export const pageOf = (raw: string | undefined, total: number, size: number) => {
  const last = Math.max(1, Math.ceil(total / size));
  return { page: Math.min(last, Math.max(1, Math.floor(Number(raw)) || 1)), last };
};
export function Pager({ page, last, href }: { page: number; last: number; href: (p: number) => string }) {
  if (last < 2) return null;
  return <div className="row" role="navigation" aria-label="Sayfalar" style={{ marginTop: 20 }}>
    {page > 1 ? <Link className="btn" href={href(page - 1)}>Daha yeni</Link> : null}
    <span className="soft">Sayfa {page} / {last}</span>
    {page < last ? <Link className="btn" href={href(page + 1)}>Daha eski</Link> : null}
  </div>;
}
