import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge } from "@/components/ui";
import { updateLeadAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = { region: "区县代理", opc: "OPC 创作者", merchant: "商家客户", gov: "政府单位" };

export default async function LeadsPage() {
  await requireRole(["admin", "region"]);
  const d = db();
  const leads = d.prepare("SELECT * FROM leads ORDER BY id DESC LIMIT 50").all() as any[];

  return (
    <div>
      <PageHeader title="合作咨询线索" desc="官网「合作咨询」表单收口：区县代理 / OPC 创作者 / 商家客户 / 政府单位四类线索统一跟进。" />
      <Panel title={`线索池（${leads.length} 条）`}>
        <table className="w-full">
          <thead><tr><th className="th">类型</th><th className="th">姓名</th><th className="th">电话</th><th className="th">县域</th><th className="th">行业/备注</th><th className="th">状态</th><th className="th">跟进</th></tr></thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td className="td"><Badge color={l.type === "gov" ? "violet" : l.type === "region" ? "blue" : l.type === "opc" ? "rose" : "amber"}>{TYPE_LABEL[l.type] || l.type}</Badge></td>
                <td className="td font-medium">{l.name}</td>
                <td className="td">{l.phone}</td>
                <td className="td">{l.county || "—"}</td>
                <td className="td max-w-56 truncate">{l.industry ? `[${l.industry}] ` : ""}{l.note}</td>
                <td className="td"><Badge color={l.status === "new" ? "amber" : l.status === "contacted" ? "blue" : "green"}>{l.status === "new" ? "待跟进" : l.status === "contacted" ? "已联系" : "已签约"}</Badge></td>
                <td className="td">
                  <form action={updateLeadAction} className="flex gap-1.5">
                    <input type="hidden" name="id" value={l.id} />
                    <select name="status" defaultValue={l.status} className="input py-1 text-xs w-24">
                      <option value="new">待跟进</option><option value="contacted">已联系</option><option value="signed">已签约</option>
                    </select>
                    <SubmitButton className="btn-ghost btn-sm">更新</SubmitButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
