"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { submitSurveyAction } from "@/lib/actions";
import { Panel } from "@/components/ui";

function SBtn() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="rounded-lg px-6 py-2.5 text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50">
      {pending ? "5位AI员工定制方案生成中（约10秒）…" : "提交问卷 → 生成定制化解决方案"}
    </button>
  );
}

const PAINS = ["客流少/进店率低", "获客成本高", "老客复购低", "利润薄/不敢涨价", "不会拍视频做内容", "员工流失/不会销售", "库存积压/损耗高", "同行价格战", "只会等客上门", "线上被电商分流"];
const NEEDS = ["拍短视频/直播", "设计活动方案", "私域社群运营", "品牌门头/包装升级", "销售话术培训", "外卖/电商上线", "会员储值体系", "异业联盟导流", "节日营销日历", "口碑/转介绍机制"];

export function SurveyPanel() {
  const [out, formAction, pending] = useActionState(submitSurveyAction, "");
  return (
    <Panel title="📋 商家调查问卷（痛点/需求全量统计 → 5位AI员工定制方案）" desc="问卷逐项入库存档；提交后自动生成：诊断定位 + 90天活动全案 + 口播脚本 + 获客作战手册 + 复购转介绍机制">
      <form action={formAction} className="space-y-4">
        <div>
          <div className="label font-semibold text-slate-700">一、基本信息</div>
          <div className="grid md:grid-cols-3 gap-2">
            <input name="county" className="input py-1.5 text-xs" placeholder="县域 *（如：曹县）" required />
            <input name="industry" className="input py-1.5 text-xs" placeholder="行业 *（如：汉服/火锅/母婴）" required />
            <input name="merchant" className="input py-1.5 text-xs" placeholder="商家名称 *" required />
            <input name="owner" className="input py-1.5 text-xs" placeholder="老板姓名" />
            <input name="phone" className="input py-1.5 text-xs" placeholder="联系电话" />
            <input name="years" className="input py-1.5 text-xs" placeholder="经营年限（如：8 年）" />
            <input name="emp_count" className="input py-1.5 text-xs" placeholder="员工人数" />
            <input name="monthly_rev" className="input py-1.5 text-xs" placeholder="月营业额区间（如：5-8 万）" />
            <input name="avg_ticket" className="input py-1.5 text-xs" placeholder="客单价（如：88 元）" />
          </div>
        </div>
        <div>
          <div className="label font-semibold text-slate-700">二、客户来源（可多选后补充）</div>
          <input name="sources" className="input py-1.5 text-xs" placeholder="如：抖音 40% / 老客介绍 30% / 路过 20% / 美团 10%" />
        </div>
        <div>
          <div className="label font-semibold text-slate-700">三、经营痛点（多选）</div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-1.5">
            {PAINS.map((p) => (
              <label key={p} className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 rounded px-2 py-1.5 cursor-pointer">
                <input type="checkbox" name="pain" value={p} />{p}
              </label>
            ))}
          </div>
        </div>
        <div>
          <div className="label font-semibold text-slate-700">四、需求点（多选）</div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-1.5">
            {NEEDS.map((n) => (
              <label key={n} className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 rounded px-2 py-1.5 cursor-pointer">
                <input type="checkbox" name="need" value={n} />{n}
              </label>
            ))}
          </div>
        </div>
        <div className="grid md:grid-cols-2 gap-2">
          <div>
            <label className="label font-semibold text-slate-700">五、90 天最想实现的目标</label>
            <input name="goal" className="input py-1.5 text-xs" placeholder="如：月营业额提升 40%，储值会员 100 人" />
          </div>
          <div>
            <label className="label font-semibold text-slate-700">六、补充说明（可选）</label>
            <input name="extra" className="input py-1.5 text-xs" placeholder="其他想告诉 AI 员工的信息" />
          </div>
        </div>
        <SBtn />
      </form>
      {pending && <div className="mt-3 text-sm text-indigo-600">问卷已入库 → 5位AI员工接力定制中：诊断 → 全案 → 脚本 → 作战手册 → 复购机制…</div>}
      {out && <pre className="mt-3 whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[600px] overflow-y-auto border border-slate-100">{out}</pre>}
    </Panel>
  );
}
