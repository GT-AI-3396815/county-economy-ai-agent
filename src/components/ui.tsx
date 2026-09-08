import Link from "next/link";
import { ORDER_STATUS } from "@/lib/types";

export function StatCard({ label, value, sub, accent = "indigo" }: { label: string; value: React.ReactNode; sub?: React.ReactNode; accent?: string }) {
  const colors: Record<string, string> = { indigo: "from-indigo-500 to-indigo-400", emerald: "from-emerald-500 to-emerald-400", amber: "from-amber-500 to-amber-400", rose: "from-rose-500 to-rose-400", violet: "from-violet-500 to-violet-400" };
  return (
    <div className="card p-4 flex items-start gap-3">
      <div className={`w-1.5 self-stretch rounded-full bg-gradient-to-b ${colors[accent] || colors.indigo}`} />
      <div>
        <div className="text-xs text-slate-500">{label}</div>
        <div className="text-2xl font-bold mt-0.5">{value}</div>
        {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
      </div>
    </div>
  );
}

export function PageHeader({ title, desc, children }: { title: string; desc?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div>
        <h1 className="text-xl font-bold">{title}</h1>
        {desc && <p className="text-sm text-slate-500 mt-1 max-w-3xl">{desc}</p>}
      </div>
      <div className="flex gap-2 flex-wrap">{children}</div>
    </div>
  );
}

const badgeColors: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-700", red: "bg-rose-50 text-rose-700", amber: "bg-amber-50 text-amber-700",
  gray: "bg-slate-100 text-slate-600", blue: "bg-sky-50 text-sky-700", indigo: "bg-indigo-50 text-indigo-700", violet: "bg-violet-50 text-violet-700",
};
export function Badge({ children, color = "gray" }: { children: React.ReactNode; color?: string }) {
  return <span className={`badge ${badgeColors[color] || badgeColors.gray}`}>{children}</span>;
}
export function OrderStatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = { draft: "gray", signed: "blue", delivering: "indigo", suspended: "amber", done: "green", terminated: "red" };
  return <Badge color={map[status]}>{ORDER_STATUS[status] || status}</Badge>;
}

export function Field({ label, children, span }: { label: string; children: React.ReactNode; span?: boolean }) {
  return (
    <div className={span ? "col-span-2" : ""}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

export function Panel({ title, desc, children, right }: { title: React.ReactNode; desc?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="card p-5 mb-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {desc && <p className="text-xs text-slate-500 mt-0.5">{desc}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="text-center text-sm text-slate-400 py-8">{text}</div>;
}

export function Crumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <div className="text-xs text-slate-400 mb-3">
      {items.map((it, i) => (
        <span key={i}>
          {i > 0 && <span className="mx-1.5">/</span>}
          {it.href ? <Link className="hover:text-indigo-600" href={it.href}>{it.label}</Link> : <span className="text-slate-600">{it.label}</span>}
        </span>
      ))}
    </div>
  );
}
