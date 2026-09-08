import { requireUser, getNavFor, defaultVersion, VERSION_META, type SysVersion } from "@/lib/auth";
import { cookies } from "next/headers";
import { ensureSeed } from "@/lib/seed";
import { ensureSeedExtras } from "@/lib/seed-extras";
import { Sidebar } from "@/components/Sidebar";
import Link from "next/link";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  ensureSeed();
  ensureSeedExtras();
  const user = await requireUser();
  const store = await cookies();
  const version: SysVersion = ["biz","gov","admin"].includes(store.get("sysver")?.value) ? (store.get("sysver")!.value as SysVersion) : defaultVersion(user.role);
  const nav = getNavFor(version, user.role);
  const vmeta = VERSION_META[version];
  return (
    <div className="flex min-h-screen">
      <div className="hidden lg:block"><Sidebar nav={nav.map(({ href, label, icon }) => ({ href, label, icon }))} user={user} version={version} /></div>
      <div className="flex-1 min-w-0">
        {/* 移动端顶栏 */}
        <div className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-2.5 flex items-center gap-2 overflow-x-auto">
          <span className="text-sm font-bold whitespace-nowrap">县域AI</span>
          {nav.slice(0, 8).map((n) => <Link key={n.href} href={n.href} className="text-xs text-slate-600 whitespace-nowrap px-2 py-1 rounded bg-slate-50">{n.icon}{n.label}</Link>)}
        </div>
        <main className="p-4 md:p-6 lg:p-8 max-w-[1500px]">{children}</main>
      </div>
    </div>
  );
}
