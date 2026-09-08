import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { MATERIAL_TYPES } from "@/lib/types";
import { saveMaterialAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";
import { OpcAgentPanel } from "@/components/OpcAgentPanel";
import { SurveyPanel } from "@/components/SurveyPanel";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function OpcPage({ searchParams }: { searchParams: Promise<any> }) {
  const user = await requireRole(["admin", "region", "opc"]);
  const sp: any = await searchParams;
  const taskType = sp.type || "all";
  const d = db();
  const isOpc = user.role === "opc";
  const typeFilter = taskType !== "all" ? (isOpc ? "AND w.kind=?" : "WHERE w.kind=?") : "";
  const typeArgs = taskType !== "all" ? [taskType] : [];
  const myTasks = isOpc
    ? d.prepare(`SELECT w.*, c.name AS county, c.province FROM workorders w LEFT JOIN counties c ON c.id=w.county_id
        WHERE (w.opc_id = ? OR w.status='open') ${typeFilter} ORDER BY (w.status='open') DESC, w.updated_at DESC LIMIT 30`).all(user.id, ...typeArgs) as any[]
    : d.prepare(`SELECT w.*, c.name AS county, c.province FROM workorders w LEFT JOIN counties c ON c.id=w.county_id
        ${typeFilter} ORDER BY (w.status='open') DESC, w.updated_at DESC LIMIT 30`).all(...typeArgs) as any[];

  // 业绩看板
  const stats = isOpc ? {
    claimed: (d.prepare("SELECT COUNT(*) c FROM workorders WHERE opc_id=?").get(user.id) as any).c,
    delivered: (d.prepare("SELECT COUNT(*) c FROM workorders WHERE opc_id=? AND status='delivered'").get(user.id) as any).c,
    passRate: (() => { const r = d.prepare("SELECT COUNT(*) total, SUM(CASE WHEN status IN ('sample_approved','batch_done','accepted','delivered') THEN 1 ELSE 0 END) ok FROM workorders WHERE opc_id=? AND status!='open'").get(user.id) as any; return r.total ? Math.round((r.ok / r.total) * 100) : 100; })(),
    assets: (d.prepare("SELECT COUNT(*) c FROM assets WHERE opc_id=?").get(user.id) as any).c,
    govJoined: (d.prepare("SELECT COUNT(*) c FROM workorders WHERE kind='gov'").get() as any).c,
  } : null;

  // 素材分库：OPC 只能看到普通分库（政企分库权限隔离）
  const latestSurvey = d.prepare("SELECT id, merchant, county_name AS county, industry, pains, needs, goal FROM merchant_surveys ORDER BY id DESC LIMIT 1").get() as any;
  const assets = d.prepare(`SELECT a.*, c.name county, u.name opc FROM assets a LEFT JOIN counties c ON c.id=a.county_id LEFT JOIN users u ON u.id=a.opc_id
    WHERE a.scope='normal' ORDER BY a.id DESC LIMIT 20`).all() as any[];

  return (
    <div>
      <PageHeader title="⑥ OPC 创作者工作台" desc="县域内容合伙人（Online Producer & Creator）：负责采集老板深度信息、拍摄素材、发起 AI 批量生成与验收提交。政企专项可参与并单独考核。" />

      {isOpc && stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-5">
          <StatCard label="认领工单" value={stats.claimed} />
          <StatCard label="已交付" value={stats.delivered} accent="emerald" />
          <StatCard label="样片通过率" value={`${stats.passRate}%`} accent="amber" />
          <StatCard label="素材库入库" value={stats.assets} accent="violet" />
          <StatCard label="政企专项（全局）" value={stats.govJoined} accent="rose" />
        </div>
      )}

      <SurveyPanel />

      <OpcAgentPanel survey={latestSurvey ? { id: latestSurvey.id, merchant: latestSurvey.merchant, county: latestSurvey.county, industry: latestSurvey.industry, pains: latestSurvey.pains, needs: latestSurvey.needs, goal: latestSurvey.goal } : null} />

      <div className="flex gap-1.5 mb-3">
        {[["all", "全部任务"], ["normal", "采集/交付任务"], ["backfill", "数据补录任务"], ["gov", "政企专项"]].map(([k, label]) => (
          <Link key={k} href={`/console/opc?type=${k}`} className={`badge ${taskType === k ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>{label}</Link>
        ))}
      </div>
      <Panel title={isOpc ? "我的任务池" : "全部创作者任务池"} desc="普通链路：采集→诊断→生成→验收→交付；补录任务：按清单完成县域档案字段补录；点击进入工单操作">
        {myTasks.length === 0 ? <p className="text-sm text-slate-400">暂无任务，等待区县运营派单。</p> : (
          <div className="space-y-2">
            {myTasks.map((w) => (
              <Link key={w.id} href={`/console/workorders/${w.id}`} className="flex items-center justify-between gap-3 border border-slate-100 rounded-lg px-4 py-3 hover:border-indigo-200 hover:bg-indigo-50/30 transition-colors">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{w.no} · {w.title}</div>
                  <div className="text-xs text-slate-400">{w.province}·{w.county} {w.status === "open" ? "· 🙋 可认领" : ""}</div>
                </div>
                <Badge color={w.status === "delivered" ? "green" : w.status === "sample_pending" ? "amber" : "blue"}>{w.status}</Badge>
              </Link>
            ))}
          </div>
        )}
      </Panel>

      <div className="grid lg:grid-cols-2 gap-5 mt-5">
        <Panel title="📝 素材登记（随手入库）" desc="拍摄/采集的素材先登记进普通分库，供 AI 生成时调用">
          <form action={saveMaterialAction} className="grid grid-cols-2 gap-2">
            <input type="hidden" name="scope" value="normal" />
            <input type="hidden" name="kind" value="photo" />
            <input name="title" className="input col-span-2" placeholder="素材标题，如：门店实拍 12 张" required />
            <input name="content" className="input col-span-2" placeholder="内容说明（拍摄场景/张数/用途）" />
            <div className="col-span-2"><SubmitButton className="btn-ghost">存入素材库</SubmitButton></div>
          </form>
        </Panel>
        <Panel title="❓ 老板采集十问（人品合一原材料）" desc="上门采集按此清单提问，答案直接填入工单采集表单">
          <ol className="text-xs text-slate-600 space-y-1 list-decimal pl-4">
            {["您这行干了多少年？当初为什么入行？", "这些年您最自豪的一件事是什么？", "您最不能容忍的同行行为是什么？", "如果只让您向顾客说一句话，您说什么？", "您的老顾客最常夸您哪一点？", "您店里哪道工序最讲究？讲究在哪？", "旺季最忙的时候是什么样的？", "您觉得生意难做，难在哪一件事上？", "如果帮您拍视频，您最想讲什么？", "明年您最想实现的一个目标是什么？"].map((q) => <li key={q}>{q}</li>)}
          </ol>
        </Panel>
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mt-5">
        <Panel title="📈 效果回流" desc="交付完成 ≥30 天的工单需回填实测数据">
          <Link className="btn-ghost btn-sm" href="/console/workorders">去工单回填 →</Link>
          <div className="text-xs text-slate-400 mt-2">回填后系统自动计算实测转化率并对照基准。</div>
        </Panel>
        <Panel title="📚 行业案例库" desc="找不到灵感时先看标杆案例">
          <Link className="btn-ghost btn-sm" href="/console/cases">浏览案例 →</Link>
          <div className="text-xs text-slate-400 mt-2">按行业查看全国县域标杆打法，一键套用。</div>
        </Panel>
        <Panel title="✅ 作业规范" desc="样片必须老板点头才能批量生产">
          <div className="text-xs text-slate-600 leading-relaxed">进门拍门头/后厨/产品/老板笑脸 4 组镜头；交付完回收晒单截图入素材库；每张工单的物料先过敏感词过滤再交付。</div>
        </Panel>
      </div>

      <Panel title="素材分库（普通库）" desc="🔒 政企素材隔离存放于政企分库，OPC 无权限查看；素材入库自动登记审计日志">
        <div className="grid md:grid-cols-2 gap-3">
          {assets.map((a) => (
            <div key={a.id} className="border border-slate-100 rounded-lg p-3">
              <div className="flex items-center gap-2">
                <Badge color="blue">{a.kind === "photo" ? "📷 图片" : a.kind === "video" ? "🎬 视频" : "📝 文案"}</Badge>
                <span className="text-sm font-medium truncate">{a.title}</span>
              </div>
              <div className="text-xs text-slate-400 mt-1">{a.county || "—"} · 上传人：{a.opc || "运营"} · {a.created_at}</div>
              <div className="text-xs text-slate-500 mt-1 line-clamp-2">{a.content}</div>
            </div>
          ))}
          {assets.length === 0 && <p className="text-sm text-slate-400">素材库为空</p>}
        </div>
      </Panel>

      <Panel title="OPC 作业规范">
        <div className="grid md:grid-cols-3 gap-3 text-sm text-slate-600">
          <div className="bg-slate-50 rounded-lg p-3"><b className="block mb-1">采集要诀</b>老板的四句话：怎么起家的、最自豪的事、最不能忍的事、想对顾客说的话——这就是「人品合一」的原材料。</div>
          <div className="bg-slate-50 rounded-lg p-3"><b className="block mb-1">素材要诀</b>进门拍门头、拍后厨/车间、拍产品特写、拍老板笑脸，4 组镜头一个不能少。</div>
          <div className="bg-slate-50 rounded-lg p-3"><b className="block mb-1">交付要诀</b>样片必须先给老板看，老板点头才能批量生产；每次交付完回收晒单截图入素材库。</div>
        </div>
      </Panel>
    </div>
  );
}
