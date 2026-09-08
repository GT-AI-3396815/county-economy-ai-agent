"use client";
import { useFormStatus } from "react-dom";
import { useActionState } from "react";
import { loginAction, fullFlowAction, trackPackageAction, complianceCheckAction, testApiAction, countyReportAction, importCountiesAction, genPlanAction } from "@/lib/actions";

export function SubmitButton({ children, className = "btn-primary", pendingText = "提交中…", disabled }: { children: React.ReactNode; className?: string; pendingText?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || disabled}>
      {pending ? pendingText : children}
    </button>
  );
}

export function LoginForm() {
  const [err, formAction] = useActionState(loginAction, null);
  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label className="label">用户名</label>
        <input name="username" className="input" placeholder="admin / finance / region / opc" defaultValue="admin" required />
      </div>
      <div>
        <label className="label">密码</label>
        <input name="password" type="password" className="input" placeholder="••••••••" defaultValue="admin123" required />
      </div>
      {err && <div className="text-sm text-rose-600 bg-rose-50 rounded-lg px-3 py-2">{err}</div>}
      <SubmitButton className="btn-primary w-full justify-center" pendingText="登录中…">登录控制台</SubmitButton>
    </form>
  );
}

export function FullFlowPanel({ code }: { code: string }) {
  const [out, formAction, pending] = useActionState(fullFlowAction, "");
  return (
    <div>
      <form action={formAction} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="code" value={code} />
        <div>
          <label className="label">进入县域（输入县域名，留空为演示县）</label>
          <input name="county" className="input" placeholder="如：曹县 / 安溪 / 婺源" style={{ minWidth: 220 }} />
        </div>
        <SubmitButton pendingText="五大员工协同生成中…（约数秒）">⚡ 一键触发全流程方案</SubmitButton>
      </form>
      {pending && <div className="mt-4 text-sm text-indigo-600">品牌顾问 → 营销策划 → 视觉设计 → 销售成交 → 客户服务，正在接力产出…</div>}
      {out && <pre className="mt-4 whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[560px] overflow-y-auto border border-slate-100">{out}</pre>}
    </div>
  );
}

export function TrackPackagePanel({ tracks }: { tracks: { code: string; name: string }[] }) {
  const [out, formAction, pending] = useActionState(trackPackageAction, "");
  return (
    <div>
      <form action={formAction} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="label">一县一品赛道</label>
          <select name="track" className="input">
            {tracks.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">县域</label>
          <input name="county" className="input" placeholder="如：安溪" />
        </div>
        <div>
          <label className="label">政企对象名称</label>
          <input name="govName" className="input" placeholder="如：某县农业农村局" />
        </div>
        <SubmitButton pendingText="五员工政企定制生成中…">🏛️ 生成政企专属定制包</SubmitButton>
      </form>
      {pending && <div className="mt-4 text-sm text-violet-600">五大员工正按赛道生成政企专属物料（品牌/营销/视觉/销售/服务）…</div>}
      {out && <pre className="mt-4 whitespace-pre-wrap text-sm bg-violet-50/50 rounded-lg p-4 max-h-[560px] overflow-y-auto border border-violet-100">{out}</pre>}
    </div>
  );
}

export function ComplianceChecker() {
  const [out, formAction, pending] = useActionState(complianceCheckAction, "");
  return (
    <div>
      <form action={formAction}>
        <textarea name="text" rows={5} className="input" placeholder="粘贴政企/招商/宣传文案，进行广告法合规校验…" />
        <div className="mt-3"><SubmitButton pendingText="规则引擎校验中…">校验文案合规性</SubmitButton></div>
      </form>
      {out && <pre className={`mt-3 whitespace-pre-wrap text-sm rounded-lg p-4 border ${out.startsWith("✅") ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-rose-50 border-rose-100 text-rose-700"}`}>{out}</pre>}
    </div>
  );
}

export function ApiTestPanel() {
  const [res, formAction, pending] = useActionState(async (_p: any, _f: FormData) => JSON.stringify(await testApiAction(), null, 1), "");
  return (
    <form action={formAction}>
      <SubmitButton pendingText="调用光体通道测试…">发送测试请求（生成一条海报文案）</SubmitButton>
      {res && <pre className="mt-3 whitespace-pre-wrap text-xs bg-slate-900 text-emerald-300 rounded-lg p-4 max-h-80 overflow-y-auto">{res}</pre>}
    </form>
  );
}

export function CountyReportPanel({ id, name, dataVersion, updatedAt }: { id: number; name: string; dataVersion?: string; updatedAt?: string }) {
  const [out, formAction, pending] = useActionState(countyReportAction, "");
  const wordCount = out ? out.replace(/\s/g, "").length : 0;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {dataVersion && (
          <span className="badge bg-slate-100 text-slate-600">
            数据版本 {dataVersion}{updatedAt ? ` · 更新于 ${String(updatedAt).slice(0, 16)}` : ""}
          </span>
        )}
        <a className="btn-ghost btn-sm" href={`/api/report/${id}?mode=doc`}>📄 下载 Word</a>
        <a className="btn-ghost btn-sm" href={`/api/report/${id}?mode=print`} target="_blank" rel="noreferrer">🖨 导出 PDF</a>
        <a className="btn-ghost btn-sm" href={`/api/report/${id}?mode=onepager`} target="_blank" rel="noreferrer">📋 一页纸汇报</a>
        <a className="btn-ghost btn-sm" href={`/api/report/${id}?mode=md`}>⬇️ 下载 Markdown</a>
      </div>
      <form action={formAction}>
        <input type="hidden" name="id" value={id} />
        <SubmitButton pendingText="5位AI员工协同编制中（实时计算1836库排名+SWOT/五力研判，约30秒）…">📑 生成 {name} 战略发展报告（专业版 · 3万字+）</SubmitButton>
      </form>
      {pending && <div className="mt-3 text-sm text-indigo-600">编制中：实时竞争力坐标 → SWOT 矩阵与五力研判 → 基本情况 → 产业打法库 → 农业/工业/商贸/项目库/物流/教育/文旅/生态/数字/金融/城乡/医疗 → 战略与 KPI → 领导班子对接图谱 → 行动日历 → 工具箱…</div>}
      {out && (
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className={`badge ${wordCount >= 30000 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>正文 {wordCount.toLocaleString()} 字{wordCount >= 30000 ? " ✓ 达标（≥3万字）" : ""}</span>
            <span className="badge bg-indigo-50 text-indigo-700">18 章 + 2 附录</span>
            <span className="text-xs text-slate-400">Word / PDF 导出含专业排版：封面、目录、A4 分页、样式化表格</span>
          </div>
          <details open>
            <summary className="cursor-pointer text-sm font-semibold text-indigo-700">报告已生成，点击展开/收起</summary>
            <pre className="mt-2 whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[720px] overflow-y-auto border border-slate-100">{out}</pre>
          </details>
        </div>
      )}
    </div>
  );
}

export function ImportCountiesPanel() {
  const [out, formAction, pending] = useActionState(importCountiesAction, "");
  return (
    <div>
      <form action={formAction}>
        <textarea name="csv" rows={6} className="input font-mono text-xs" placeholder={"区划编码,县名,GDP亿,人口万,物产/产业,经济评级\n500229,城口县,120,22.6,老腊肉/蜂蜜/文旅,C\n130930,吴桥县,110,26,杂技文旅,C"} />
        <div className="mt-3 flex items-center gap-3">
          <SubmitButton pendingText="逐行匹配入库中…">批量导入 / 更新县域数据</SubmitButton>
          <span className="text-xs text-slate-400">按区划编码或县名匹配，仅更新有值字段并记录审计</span>
        </div>
      </form>
      {out && <pre className={`mt-3 whitespace-pre-wrap text-sm rounded-lg p-3 border ${out.startsWith("✅") ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-rose-50 border-rose-100 text-rose-700"}`}>{out}</pre>}
    </div>
  );
}


export function QuickPlanPanel({ code }: { code: string }) {
  const [out, formAction, pending] = useActionState(genPlanAction, "");
  const wc = out ? out.replace(/\s/g, "").length : 0;
  return (
    <div>
      <div className="grid md:grid-cols-3 gap-2 mb-2">
        <input name="merchant" form="qp" className="input py-1.5 text-xs" placeholder="商家名称 *（如：曹县汉服体验馆）" required />
        <input name="owner" form="qp" className="input py-1.5 text-xs" placeholder="老板姓名" />
        <input name="county" form="qp" className="input py-1.5 text-xs" placeholder="所在县域 *（如：曹县）" required />
        <input name="ticket" form="qp" className="input py-1.5 text-xs" placeholder="客单价（如：199 元）" />
        <input name="rev" form="qp" className="input py-1.5 text-xs" placeholder="月营收区间（如：6-8 万）" />
        <input name="goal" form="qp" className="input py-1.5 text-xs" placeholder="90 天目标（如：营业额+40%）" />
      </div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {["客流少", "获客成本高", "复购低", "利润薄", "不会拍视频", "同行价格战"].map((p) => (
          <label key={p} className="flex items-center gap-1 text-xs bg-slate-50 rounded px-2 py-1 cursor-pointer">
            <input type="checkbox" name="pain" value={p} form="qp" />{p}
          </label>
        ))}
      </div>
      <form id="qp" action={formAction}>
        <input type="hidden" name="code" value={code} />
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label">选择产出</label>
            <select name="material" className="input py-1.5 text-xs">
              <option value="cost_optimizer">💰 降本增效方案（五维测算）</option>
              <option value="acquisition_plan">📈 30 天获客作战日历</option>
              <option value="merchant_playbook">📘 获客作战手册（转化率版）</option>
            </select>
          </div>
          <SubmitButton pendingText="按商家档案定制生成中…">⚡ 生成定制产出</SubmitButton>
        </div>
      </form>
      {pending && <div className="mt-3 text-sm text-indigo-600">正在结合商家档案定制生成…</div>}
      {out && (
        <div className="mt-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="badge bg-emerald-50 text-emerald-700">{wc.toLocaleString()} 字</span>
            <span className="badge bg-indigo-50 text-indigo-700">已按商家画像定制</span>
          </div>
          <pre className="whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[560px] overflow-y-auto border border-slate-100">{out}</pre>
        </div>
      )}
    </div>
  );
}
export function LaunchUsePanel({ systems }: { systems: { code: string; name: string }[] }) {
  const [out, formAction, pending] = useActionState(genPlanAction, "");
  return (
    <div>
      <form action={formAction} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <input type="hidden" name="material" value="launch_toolkit" />
        <div>
          <label className="label">选择发售系统</label>
          <select name="system" className="input">
            {systems.map((s) => <option key={s.code} value={s.code + " " + s.name}>{s.code} {s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">所在县域</label>
          <input name="county" className="input" placeholder="如：曹县" />
        </div>
        <div>
          <label className="label">行业</label>
          <input name="industry" className="input" placeholder="如：火锅/母婴（留空为综合）" />
        </div>
        <SubmitButton pendingText="落地工具包生成中…">⚡ 生成落地执行工具包</SubmitButton>
      </form>
      <p className="text-xs text-slate-400 mt-2">产出：动作清单 + 30 天节奏表 + 话术物料包 + 考核 KPI + 避坑清单——把系统介绍变成能上手执行的操作手册。</p>
      {pending && <div className="mt-3 text-sm text-indigo-600">工具包生成中…</div>}
      {out && <pre className="mt-3 whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[560px] overflow-y-auto border border-slate-100">{out}</pre>}
    </div>
  );
}
