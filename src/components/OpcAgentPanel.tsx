"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { opcEmployeeAction, opcUploadGenerateAction } from "@/lib/actions";
import { Panel } from "@/components/ui";

function RunBtn({ children, tone = "indigo" }: { children: React.ReactNode; tone?: string }) {
  const { pending } = useFormStatus();
  const cls: Record<string, string> = {
    indigo: "bg-indigo-600 text-white hover:bg-indigo-700",
    emerald: "bg-emerald-600 text-white hover:bg-emerald-700",
    violet: "bg-violet-600 text-white hover:bg-violet-700",
    amber: "bg-amber-500 text-white hover:bg-amber-600",
    rose: "bg-rose-600 text-white hover:bg-rose-700",
  };
  return (
    <button type="submit" disabled={pending} className={`rounded-md px-2.5 py-1.5 text-xs font-medium text-white transition-colors disabled:opacity-50 ${cls[tone]}`}>
      {pending ? "生成中…" : children}
    </button>
  );
}

const EMPLOYEES: { key: string; name: string; title: string; tone: string; actions: [string, string][] }[] = [
  { key: "brand", name: "品牌顾问", title: "首席品牌官", tone: "indigo", actions: [["diagnosis", "出经营诊断报告"], ["moments", "写品牌故事朋友圈"]] },
  { key: "marketing", name: "营销策划", title: "首席增长官", tone: "emerald", actions: [["campaign", "出活动全案"], ["moments", "写朋友圈 7 天序列"]] },
  { key: "visual", name: "视觉设计", title: "IP运营官", tone: "violet", actions: [["video_script", "出数字人口播脚本"], ["poster", "出海报文案"]] },
  { key: "sales", name: "销售成交", title: "首席成单官", tone: "amber", actions: [["scripts", "出成交话术库"], ["manual", "出县域获客手册"]] },
  { key: "service", name: "客户服务", title: "首席体验官", tone: "rose", actions: [["referral", "出转介绍方案"], ["faq", "出 FAQ 问答库"]] },
];

export function OpcAgentPanel({ survey }: {
  survey?: { id: number; merchant: string; county: string; industry: string; pains: string; needs: string; goal: string } | null;
}) {
  const [out, formAction, pending] = useActionState(opcEmployeeAction, "");
  const [upOut, upAction, upPending] = useActionState(opcUploadGenerateAction, "");
  return (
    <Panel
      title="🤖 5位AI员工操作台（点击即产出，成果自动存入素材库）"
      desc="按下方商家上下文定制生成；每个按钮都是真实生成动作"
    >
      {survey && (
        <div className="mb-3 border border-indigo-200 bg-indigo-50/60 rounded-lg p-3 text-xs leading-relaxed">
          <b className="text-indigo-700">当前定制商家：{survey.merchant}</b>（{survey.county} · {survey.industry}）
          <div className="mt-1">痛点：<span className="text-rose-600">{survey.pains || "未填"}</span> ｜ 需求：<span className="text-emerald-700">{survey.needs || "未填"}</span> ｜ 90天目标：{survey.goal || "未填"}</div>
          <div className="mt-1 text-slate-500">以下 10 个操作按钮将自动基于该商家的痛点与需求定制生成（无需重复填写）。</div>
        </div>
      )}
      <div className="grid md:grid-cols-2 xl:grid-cols-5 gap-3">
        {EMPLOYEES.map((e) => (
          <div key={e.key} className="border border-slate-200 rounded-lg p-3 flex flex-col gap-2">
            <div>
              <div className="text-sm font-semibold">{e.name}</div>
              <div className="text-[11px] text-slate-400">{e.title}</div>
            </div>
            {e.actions.map(([mat, label]) => (
              <form key={mat} action={formAction} className="space-y-1.5">
                <input type="hidden" name="agent" value={e.key} />
                <input type="hidden" name="material" value={mat} />
                {survey && <input type="hidden" name="survey_id" value={survey.id} />}
                {!survey && <input name="county" className="input py-1 text-xs" placeholder="县域，如：曹县" required />}
                {!survey && <input name="industry" className="input py-1 text-xs" placeholder="行业（选填）" />}
                {!survey && <input name="merchant" className="input py-1 text-xs" placeholder="商家名（选填）" />}
                <input name="topic" className="input py-1 text-xs" placeholder={survey ? "补充要求（选填）" : "主题/要求（选填）"} />
                <RunBtn tone={e.tone}>{label}</RunBtn>
              </form>
            ))}
          </div>
        ))}
      </div>
      {(pending || out) && (
        <div className="mt-4">
          {pending && <div className="text-sm text-indigo-600">AI 员工按商家痛点定制生成中…（完成后自动存入素材分库）</div>}
          {out && <pre className="whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[460px] overflow-y-auto border border-slate-100">{out}</pre>}
        </div>
      )}

      {/* 上传资料 · 定制生成 */}
      <div className="mt-4 border-2 border-dashed border-indigo-200 rounded-lg p-4 bg-indigo-50/30">
        <div className="text-sm font-semibold mb-2">📎 上传资料 · 定制生成（AI 先读懂你的资料，再产出结果）</div>
        <form action={upAction} className="grid md:grid-cols-3 gap-2">{survey && <input type="hidden" name="survey_id" value={survey.id} />}
          <div>
            <label className="label">员工与产出</label>
            <select name="agent" className="input py-1 text-xs">
              <option value="brand">品牌顾问</option><option value="marketing">营销策划</option>
              <option value="visual">视觉设计</option><option value="sales">销售成交</option>
              <option value="service">客户服务</option>
            </select>
          </div>
          <div>
            <label className="label">产出类型</label>
            <select name="material" className="input py-1 text-xs">
              <option value="diagnosis">经营诊断报告</option><option value="campaign">活动全案</option>
              <option value="video_script">口播脚本</option><option value="scripts">成交话术库</option>
              <option value="acquisition_plan">30天获客日历</option><option value="cost_optimizer">降本增效方案</option>
              <option value="merchant_playbook">获客作战手册</option><option value="poster">海报文案</option>
            </select>
          </div>
          <div>
            <label className="label">县域</label>
            <input name="county" className="input py-1 text-xs" placeholder="如：曹县" />
          </div>
          <div>
            <label className="label">上传资料（Word/PDF/JPG/PNG，可多选，≤50MB）</label>
            <input type="file" name="file" accept=".docx,.pdf,.jpg,.jpeg,.png" multiple className="input py-1 text-xs" />
          </div>
          <div>
            <label className="label">或直接粘贴资料内容</label>
            <textarea name="pasted" rows={2} className="input py-1 text-xs" placeholder="粘贴菜单价目/客户评价/聊天记录/营业执照信息…" />
          </div>
          <div>
            <label className="label">行业（选填）</label>
            <input name="industry" className="input py-1 text-xs" placeholder="如：汉服" />
          </div>
          <div className="md:col-span-3">
            <RunBtn tone="violet">📎 上传 / 粘贴资料并生成</RunBtn>
            <span className="text-xs text-slate-400 ml-2">支持 Word/PDF；AI 引用资料事实生成，原文与成果自动入库并关联问卷。</span>
          </div>
        </form>
        {upPending && <div className="mt-2 text-sm text-indigo-600">正在读取资料并生成…</div>}
        {upOut && <pre className="mt-2 whitespace-pre-wrap text-sm bg-white rounded-lg p-4 max-h-[420px] overflow-y-auto border border-indigo-100">{upOut}</pre>}
      </div>
    </Panel>
  );
}
