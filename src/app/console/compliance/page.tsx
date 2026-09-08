import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { addSensitiveWordAction, deleteSensitiveWordAction } from "@/lib/actions";
import { SubmitButton, ComplianceChecker } from "@/components/client";
import { getApiConfig } from "@/lib/compliance";

export const dynamic = "force-dynamic";

export default async function CompliancePage() {
  await requireRole(["admin", "finance"]);
  const d = db();
  const cfg = getApiConfig();
  const words = d.prepare("SELECT * FROM sensitive_words ORDER BY level DESC, id").all() as any[];
  const audits = d.prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 40").all() as any[];
  const govAssets = d.prepare("SELECT COUNT(*) c FROM assets WHERE scope='gov'").get() as any;
  const normalAssets = d.prepare("SELECT COUNT(*) c FROM assets WHERE scope='normal'").get() as any;

  return (
    <div>
      <PageHeader title="⑩ 合规安全模块" desc="素材权限隔离 · 操作留痕审计 · 敏感词过滤 · AI 数字水印 · 导出管控 · 政企/招商文案合规校验" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="审计流水" value={(d.prepare("SELECT COUNT(*) c FROM audit_logs").get() as any).c} sub="全量操作留痕" />
        <StatCard label="敏感词库" value={words.length} sub="block 级替换 / review 级标注" accent="amber" />
        <StatCard label="素材分库隔离" value={`普通 ${normalAssets.c} / 政企 ${govAssets.c}`} accent="violet" sub="OPC 不可见政企库" />
        <StatCard label="数字水印" value={cfg.watermark ? "已启用" : "未配置"} sub="全物料自动打标" accent="emerald" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="敏感词过滤" desc="生成环节强制过滤；block 级自动替换，review 级标注待人工核实">
          <form action={addSensitiveWordAction} className="flex gap-2 mb-3">
            <input name="word" className="input" placeholder="新增敏感词" required />
            <select name="level" className="input w-28"><option value="block">block 替换</option><option value="review">review 标注</option></select>
            <input name="replacement" className="input w-28" placeholder="替换为" defaultValue="▓▓" />
            <SubmitButton className="btn-ghost">添加</SubmitButton>
          </form>
          <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
            {words.map((w) => (
              <span key={w.id} className={`badge ${w.level === "block" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}>
                {w.word}
                <form action={deleteSensitiveWordAction} className="inline ml-1">
                  <input type="hidden" name="id" value={w.id} />
                  <button className="text-slate-400 hover:text-rose-600">×</button>
                </form>
              </span>
            ))}
          </div>
        </Panel>

        <Panel title="政企 / 招商文案合规校验" desc="规则引擎：广告法绝对化用语、权威背书、医疗功效、收益承诺、诱导表述等">
          <ComplianceChecker />
        </Panel>
      </div>

      <div className="grid lg:grid-cols-2 gap-5 mt-5">
        <Panel title="审计日志（操作留痕）" desc="登录、生成、验收、配置变更全记录">
          <div className="max-h-80 overflow-y-auto space-y-1.5">
            {audits.map((a) => (
              <div key={a.id} className="text-xs flex gap-2 py-1 border-b border-slate-50">
                <span className="text-slate-400 shrink-0">{a.ts?.slice(5, 16)}</span>
                <span className="font-medium shrink-0">{a.username}</span>
                <Badge color={a.role === "admin" ? "indigo" : a.role === "finance" ? "amber" : a.role === "region" ? "blue" : "violet"}>{a.role}</Badge>
                <span className="shrink-0">{a.action}</span>
                <span className="text-slate-500 truncate">{a.target} {a.detail}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="权限隔离与导出管控">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2 border-b border-slate-100"><span>素材权限隔离</span><Badge color="green">生效中</Badge></div>
            <div className="text-xs text-slate-500 -mt-1 mb-1">OPC 创作者仅可见「普通分库」；政企分库仅总部运营/区县运营可见（工单中台强制校验 scope）。</div>
            <div className="flex justify-between py-2 border-b border-slate-100"><span>AI 数字水印</span><Badge color="green">{cfg.watermark}</Badge></div>
            <div className="text-xs text-slate-500 -mt-1 mb-1">所有 AI 生成物料自动附加水印行，可追溯生成时间与系统来源。</div>
            <div className="flex justify-between py-2 border-b border-slate-100"><span>导出管控</span><Badge color={cfg.export_control ? "amber" : "green"}>{cfg.export_control ? "需总部审批" : "台账内自由导出"}</Badge></div>
            <div className="text-xs text-slate-500 -mt-1 mb-1">对账凭证 / 县域资源导出均记录审计流水；导出含水印与导出人信息。</div>
            <div className="flex justify-between py-2"><span>隐私脱敏</span><Badge color="green">手机号/姓名自动打码</Badge></div>
            <div className="text-xs text-slate-500 -mt-1">线索与商家台账中的手机号仅完整显示给总部角色。</div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
