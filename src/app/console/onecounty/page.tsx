import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { createGovProjectAction, signGovProjectAction } from "@/lib/actions";
import { SubmitButton, TrackPackagePanel } from "@/components/client";
import { TRACKS, GOV_STEPS } from "@/lib/data/launch";
import { AGENTS, AGENT_STYLES } from "@/lib/types";
import Link from "next/link";
import { allCounties } from "@/lib/lookups";

export const dynamic = "force-dynamic";

export default async function OneCountyPage() {
  await requireRole(["admin", "region", "finance"]);
  const d = db();
  const projects = d.prepare(`SELECT g.*, c.name county, c.province FROM gov_projects g LEFT JOIN counties c ON c.id=g.county_id ORDER BY g.id DESC`).all() as any[];
  const govWos = d.prepare(`SELECT w.*, c.name county FROM workorders w LEFT JOIN counties c ON c.id=w.county_id WHERE w.kind='gov' ORDER BY w.id DESC`).all() as any[];
  const counties = allCounties();

  return (
    <div>
      <PageHeader title="⑧ 一县一品 · 政企定制包" desc="四大赛道 · 政企专属五员工定制 · 10 步交付流程 · 高清算力通道。政府客户提交产业资料、接收整套宣传物料。" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="政企项目" value={projects.length} sub={`签约 ${projects.filter((p) => p.signed_at).length} 个`} />
        <StatCard label="政企订单金额" value={`¥${((d.prepare("SELECT COALESCE(SUM(amount),0) a FROM orders WHERE kind='gov'").get() as any).a / 10000).toFixed(1)} 万`} accent="emerald" />
        <StatCard label="专项工单" value={govWos.length} accent="violet" />
        <StatCard label="高清算力通道" value="已开通" sub="政企物料走 HD 通道生产" accent="amber" />
      </div>

      <Panel title="四大赛道" desc="每条赛道均含五大员工政企专属定制项">
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
          {TRACKS.map((t) => (
            <div key={t.code} className="border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">{t.name}</h3>
                <Badge color="violet">¥{t.amount / 10000}万</Badge>
              </div>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">{t.desc}</p>
              <div className="mt-3 space-y-1">
                {Object.keys(AGENTS).map((k) => (
                  <div key={k} className="text-[11px] flex gap-1.5">
                    <Badge color={AGENTS[k as keyof typeof AGENTS].color}>{AGENTS[k as keyof typeof AGENTS].name}</Badge>
                    <span className="text-slate-500 line-clamp-1">{(t.gov_outputs as any)[k]}</span>
                  </div>
                ))}
              </div>              <div className="mt-3 text-[11px] text-slate-400 border-t border-slate-100 pt-2">示例产出：{t.sample_products.join(" / ")}</div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="政企专属定制包生成器" desc="选择赛道与县域，五大员工按政企口径生成专属物料（品牌/营销/视觉/销售/服务）">
        <TrackPackagePanel tracks={TRACKS.map((t) => ({ code: t.code, name: t.name }))} />
      </Panel>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="政企项目台账" desc="访谈 → 签约（自动生成政企订单）→ 交付">
          <form action={createGovProjectAction} className="grid grid-cols-2 gap-2 mb-3">
            <input name="name" className="input" placeholder="项目名称，如：某县文旅局年框" required />
            <select name="track" className="input">{TRACKS.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}</select>
            <select name="county_id" className="input">{counties.map((c: any) => <option key={c.id} value={c.id}>{c.province}·{c.name}</option>)}</select>
            <input name="contact" className="input" placeholder="对接人及单位" />
            <input name="phone" className="input" placeholder="联系电话" />
            <input name="amount" type="number" className="input" placeholder="预算金额（元）" defaultValue={198000} />
            <div className="col-span-2"><SubmitButton>登记政企项目</SubmitButton></div>
          </form>
          <div className="max-h-80 overflow-y-auto">
            {projects.map((p) => (
              <div key={p.id} className="border border-slate-100 rounded-lg p-3 mb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">🏛️ {p.name}</span>
                  <Badge color={p.signed_at ? "green" : "amber"}>{p.signed_at ? "已签约" : "访谈中"}</Badge>
                </div>
                <div className="text-xs text-slate-400 mt-1">{p.province}·{p.county} · {TRACKS.find((t) => t.code === p.track)?.name || p.track} · 对接：{p.contact} · ¥{Number(p.amount).toLocaleString()}</div>
                {!p.signed_at && (
                  <form action={signGovProjectAction} className="mt-2">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="county_id" value={p.county_id} />
                    <input type="hidden" name="track" value={p.track} />
                    <input type="hidden" name="amount" value={p.amount} />
                    <SubmitButton className="btn-ghost btn-sm">确认签约并生成订单 + 10 步工单</SubmitButton>
                  </form>
                )}
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="政企专项工单（10 步流程）" desc="样片与方案分阶段验收；高清通道批量生产；成套打包交付">
          <div className="space-y-3">
            {govWos.map((w) => (
              <Link key={w.id} href={`/console/workorders/${w.id}`} className="block border border-slate-100 rounded-lg p-3 hover:border-indigo-200 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{w.no} · {w.title}</span>
                  <Badge color={w.status === "delivered" ? "green" : "amber"}>{w.status === "delivered" ? "已交付" : "推进中"}</Badge>
                </div>
                <div className="mt-2 flex gap-0.5">
                  {GOV_STEPS.map((s) => <div key={s.idx} title={s.name} className={`flex-1 h-1.5 rounded-full ${s.idx <= w.gov_step ? "bg-violet-500" : "bg-slate-200"}`} />)}
                </div>
                <div className="text-xs text-slate-400 mt-1.5">{w.province}·{w.county} · 已推进至第 {Math.max(w.gov_step, 0)} 步 / 10 · {GOV_STEPS[Math.max(w.gov_step - 1, 0)]?.name}</div>
              </Link>
            ))}
            {govWos.length === 0 && <p className="text-sm text-slate-400">暂无政企专项工单，签约项目后自动创建。</p>}
          </div>
        </Panel>
      </div>
    </div>
  );
}
