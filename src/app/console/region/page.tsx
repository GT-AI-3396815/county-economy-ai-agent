import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { createMerchantAction, assignCountiesAction } from "@/lib/actions";
import { allCounties } from "@/lib/lookups";
import { SubmitButton } from "@/components/client";
import { NORMAL_STEPS } from "@/lib/types";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function RegionPage() {
  const user = await requireRole(["admin", "region"]);
  const d = db();
  const scopeWhere = user.role === "region" && user.region_code ? "WHERE c.province = ?" : "";
  const scopeArgs = user.role === "region" && user.region_code ? [user.region_code] : [];
  const merchants = d.prepare(`SELECT m.*, c.name county, c.province, i.name industry FROM merchants m
    LEFT JOIN counties c ON c.id=m.county_id LEFT JOIN industries i ON i.code=m.industry_code
    ${scopeWhere} ORDER BY m.id DESC LIMIT 50`).all(...scopeArgs) as any[];
  const counties = d.prepare(`SELECT c.*, (SELECT COUNT(*) FROM orders o WHERE o.county_id=c.id) orders FROM counties c ${scopeWhere} ORDER BY c.gdp_yi DESC`).all(...scopeArgs) as any[];
  const woSql = `SELECT w.*, c.name county FROM workorders w LEFT JOIN counties c ON c.id=w.county_id ${scopeArgs.length ? "WHERE c.province = ?" : ""} ORDER BY w.updated_at DESC LIMIT 10`;
  const wos = scopeArgs.length ? d.prepare(woSql).all(...scopeArgs) as any[] : d.prepare(woSql).all() as any[];
  const assignees = d.prepare("SELECT id, name, role FROM users WHERE role IN ('opc','region','admin') AND status='active'").all() as any[];
  const opcs = d.prepare(`SELECT u.*, (SELECT COUNT(*) FROM workorders w WHERE w.opc_id=u.id) tasks, (SELECT COUNT(*) FROM workorders w WHERE w.opc_id=u.id AND w.status='delivered') done FROM users u WHERE u.role='opc'`).all() as any[];

  const signedCount = merchants.filter((m) => m.status === "signed").length;

  return (
    <div>
      <PageHeader title="⑦ 县域运营后台" desc="辖区台账（商家/政企分开）· OPC 考核统计 · 拓客/续费/政企落地看板 · 县域资源库（谈单前功课）">
        <a className="btn-ghost" href="/api/export/counties">导出辖区资源 CSV</a>
      </PageHeader>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="辖区商家" value={merchants.length} sub={`已签约 ${signedCount} · 意向 ${merchants.length - signedCount}`} />
        <StatCard label="辖区县域点位" value={counties.length} accent="emerald" />
        <StatCard label="OPC 创作者" value={opcs.length} accent="violet" />
        <StatCard label="在途工单" value={wos.filter((w) => w.status !== "delivered").length} accent="amber" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="商家台账" desc="线上签约后自动进入交付排期">
          <form action={createMerchantAction} className="grid grid-cols-2 gap-2 mb-3">
            <input name="name" className="input" placeholder="商家名称" required />
            <select name="industry_code" className="input">
              {d.prepare("SELECT code,name FROM industries").all().map((i: any) => <option key={i.code} value={i.code}>{i.name}</option>)}
            </select>
            <select name="county_id" className="input">
              {counties.slice(0, 50).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input name="owner_name" className="input" placeholder="老板姓名" />
            <input name="phone" className="input" placeholder="联系电话" />
            <SubmitButton>录入意向商家</SubmitButton>
          </form>
          <div className="max-h-72 overflow-y-auto">
            {merchants.map((m) => (
              <div key={m.id} className="flex items-center justify-between text-sm py-1.5 border-b border-slate-50">
                <span>{m.name} <span className="text-xs text-slate-400">· {m.industry} · {m.county}</span></span>
                <Badge color={m.status === "signed" ? "green" : "amber"}>{m.status === "signed" ? "已签约" : "意向"}</Badge>
              </div>
            ))}
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel title="辖区批量分配（按省 → OPC/运营）" desc="覆盖管理：把整省县域分配给责任人，告别“随缘式”覆盖">
            <form action={assignCountiesAction} className="grid grid-cols-3 gap-2 items-end mb-2">
              <div><label className="label">省份</label>
                <select name="province" className="input">
                  {[...new Set(allCounties().map((c) => c.province))].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div><label className="label">分配给</label>
                <select name="user_id" className="input">
                  {opcs.map((o) => <option key={o.id} value={o.id}>{o.name}（OPC）</option>)}
                  {assignees.filter((x) => x.role !== "opc").map((x) => <option key={x.id} value={x.id}>{x.name}（{x.role === "admin" ? "总部" : "县域运营"}）</option>)}
                </select>
              </div>
              <SubmitButton>整省分配</SubmitButton>
            </form>
            <div className="text-xs text-slate-400 mb-3">重复分配自动去重（同县同人不重复）；分配结果计入 OPC 任务池与辖区台账。</div>
          </Panel>
          <Panel title="OPC 考核统计" desc="样片通过率与交付数为考核核心指标">
            {opcs.map((o) => (
              <div key={o.id} className="flex items-center justify-between text-sm py-2 border-b border-slate-50">
                <span>{o.name} <span className="text-xs text-slate-400">{o.region_code || ""}</span></span>
                <span className="text-xs text-slate-500">认领 {o.tasks} · 交付 {o.done}</span>
              </div>
            ))}
            <div className="text-xs text-slate-400 mt-2">考核规则：样片通过率 ≥ 80% 且月交付 ≥ 4 单为达标；政企专项参与单独计分。</div>
          </Panel>
          <Panel title="拓客 · 续费 · 政企落地看板">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between"><span>🧲 拓客：本月新签商家</span><b>{merchants.filter((m) => m.status === "signed").length} 家</b></div>
              <div className="flex justify-between"><span>🔁 续费：临近到期订单（9 个月后）</span><b>{(d.prepare("SELECT COUNT(*) c FROM orders WHERE kind='merchant' AND status='delivering'").get() as any).c} 单在服务</b></div>
              <div className="flex justify-between"><span>🏛️ 政企落地：专项工单推进中</span><b>{(d.prepare("SELECT COUNT(*) c FROM workorders WHERE kind='gov' AND status!='delivered'").get() as any).c} 个</b></div>
              <div className="flex justify-between"><span>📞 待跟进线索</span><b>{(d.prepare("SELECT COUNT(*) c FROM leads WHERE status='new'").get() as any).c} 条</b></div>
            </div>
          </Panel>
        </div>
      </div>

      <Panel title="县域资源库（谈单功课）" desc="进入县城前先做功课：物产、非遗、龙头、配套、研判">
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {counties.slice(0, 9).map((c: any) => (
            <Link key={c.id} href={`/console/map/${c.id}`} className="border border-slate-100 rounded-lg p-3 hover:border-indigo-200 transition-colors">
              <div className="flex items-center justify-between">
                <b className="text-sm">{c.province}·{c.name}</b><Badge color="blue">{c.econ_grade} 档</Badge>
              </div>
              <div className="text-xs text-slate-500 mt-1 line-clamp-1">物产：{c.specialties || "—"}</div>
              <div className="text-xs text-slate-500 line-clamp-1">龙头：{c.firms || "—"}</div>
              <div className="text-xs text-indigo-600 mt-1.5">查看完整研判档案 →</div>
            </Link>
          ))}
        </div>
      </Panel>
    </div>
  );
}
