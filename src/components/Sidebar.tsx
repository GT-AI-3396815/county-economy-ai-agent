"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction, setVersionAction } from "@/lib/actions";

type Ver = "gov" | "biz" | "admin";

export function Sidebar({ nav, user, version }: {
  nav: { href: string; label: string; icon: string }[];
  user: { name: string; role: string };
  version: Ver;
}) {
  const path = usePathname();
  const roleNames: Record<string, string> = { admin: "总部运营", finance: "总部财务", region: "县域运营", opc: "OPC创作者" };
  const meta: Record<Ver, { name: string; brand: string; desc: string }> = {
    gov: { name: "政务版", brand: "县域经济AI系统 · 政务版", desc: "面向县域政府 · 战略研判 / 工程督办 / 政企合作" },
    biz: { name: "商家版", brand: "县域经济AI系统 · 商家版", desc: "面向县域商家 · 精准获客 / 交付管理 / 降本增效" },
    admin: { name: "后台管理", brand: "县域经济AI系统 · 后台管理", desc: "账号权限 · 接口配置 · 系统设置" },
  };
  const accent = version === "admin"
    ? { active: "bg-slate-200 text-slate-800 font-medium", tab: "bg-slate-700 text-white", off: "bg-white text-slate-600 border border-slate-300 hover:border-slate-500", brand: "text-slate-700", avatar: "bg-slate-200 text-slate-700" }
    : version === "gov"
    ? { active: "bg-indigo-50 text-indigo-700 font-medium", tab: "bg-indigo-600 text-white", off: "bg-white text-slate-600 border border-slate-200 hover:border-indigo-300", brand: "text-indigo-700", avatar: "bg-indigo-100 text-indigo-700" }
    : { active: "bg-emerald-50 text-emerald-700 font-medium", tab: "bg-emerald-600 text-white", off: "bg-white text-slate-600 border border-slate-200 hover:border-emerald-300", brand: "text-emerald-700", avatar: "bg-emerald-100 text-emerald-700" };

  return (
    <aside className="w-60 shrink-0 border-r border-slate-200 bg-white h-screen sticky top-0 flex flex-col">
      <div className="px-5 py-4 border-b border-slate-100">
        <Link href="/console" className={`text-[14px] font-bold leading-tight block ${accent.brand}`}>
          {meta[version].brand}
        </Link>
        <div className="text-[11px] text-slate-400 mt-1">{meta[version].desc}</div>
      </div>

      <div className="px-4 pt-3">
        <form action={setVersionAction} className="grid grid-cols-2 gap-1.5">
          <button name="ver" value="gov" className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${version === "gov" ? accent.tab : accent.off}`}>🏛️ 政务版</button>
          <button name="ver" value="biz" className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${version === "biz" ? accent.tab : accent.off}`}>🏪 商家版</button>
        </form>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
        {nav.map((n) => {
          const active = path === n.href || (n.href !== "/console" && path.startsWith(n.href));
          return (
            <Link key={n.href} href={n.href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${active ? accent.active : "text-slate-600 hover:bg-slate-50"}`}>
              <span className="text-base">{n.icon}</span>{n.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-100 px-4 pt-3">
        <form action={setVersionAction}>
        </form>
      </div>
      {/* 左下角后台管理入口 */}
      <div className="border-t border-slate-100 px-4 pt-3">
        <form action={setVersionAction}>
          <button name="ver" value="admin" className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 py-1.5 text-xs text-slate-600 hover:bg-slate-50 hover:border-slate-400 transition-colors">⚙️ 后台管理</button>
        </form>
      </div>
            <div className="border-t border-slate-100 p-4 flex items-center gap-3">
        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold ${accent.avatar}`}>
          {user.name.slice(-2, -1)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{user.name}</div>
          <div className="text-xs text-slate-400">{roleNames[user.role]} · {meta[version].name}</div>
        </div>
        <form action={logoutAction}>
          <button className="text-xs text-slate-400 hover:text-rose-600">退出</button>
        </form>
      </div>
    </aside>
  );
}
