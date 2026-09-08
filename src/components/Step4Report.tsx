"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { genPlanAction } from "@/lib/actions";

function Go() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn-primary">
      {pending ? "生成诊断报告中…" : "⚡ 生成分析报告"}
    </button>
  );
}

export function Step4Report({ code, county, merchant }: { code: string; county: string; merchant: string }) {
  const [out, formAction, pending] = useActionState(genPlanAction, "");
  return (
    <div>
      <form action={formAction} className="flex flex-wrap items-end gap-3 mb-3">
        <input type="hidden" name="material" value="diagnosis" />
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="county" value={county} />
        <input type="hidden" name="merchant" value={merchant} />
        <Go />
        <span className="text-xs text-slate-400">经营环境 → 现状诊断 → 五员工处方（结合县域档案与行业痛点）</span>
      </form>
      {pending && <div className="text-sm text-indigo-600">诊断生成中…</div>}
      {out && <pre className="mt-3 whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-4 max-h-[520px] overflow-y-auto border border-slate-100">{out}</pre>}
    </div>
  );
}
