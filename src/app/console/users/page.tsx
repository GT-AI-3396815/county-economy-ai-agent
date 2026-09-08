import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge } from "@/components/ui";
import { createUserAction, toggleUserAction } from "@/lib/actions";
import { SubmitButton } from "@/components/client";

export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<string, string> = { admin: "总部运营", finance: "总部财务", region: "区县运营", opc: "OPC创作者" };

export default async function UsersPage() {
  await requireRole(["admin"]);
  const d = db();
  const users = d.prepare("SELECT * FROM users ORDER BY id").all() as any[];

  return (
    <div>
      <PageHeader title="账号与三级角色权责" desc="总部运营（全域）· 总部财务（台账对账）· 区县运营（辖区）· OPC 创作者（工作台）；商家/政府单位无系统登录权限，由区县代为操作。" />
      <div className="grid lg:grid-cols-3 gap-5">
        <Panel title="新建账号">
          <form action={createUserAction} className="space-y-3">
            <div><label className="label">用户名</label><input name="username" className="input" required /></div>
            <div><label className="label">姓名</label><input name="name" className="input" required /></div>
            <div><label className="label">角色</label><select name="role" className="input">{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div><label className="label">辖区（区县角色填省份）</label><input name="region_code" className="input" placeholder="如：山东" /></div>
            <div><label className="label">初始密码</label><input name="password" className="input" defaultValue="123456" required /></div>
            <SubmitButton>创建</SubmitButton>
          </form>
        </Panel>
        <div className="lg:col-span-2">
          <Panel title="账号列表">
            <table className="w-full">
              <thead><tr><th className="th">用户名</th><th className="th">姓名</th><th className="th">角色</th><th className="th">辖区</th><th className="th">状态</th><th className="th">操作</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="td font-medium">{u.username}</td>
                    <td className="td">{u.name}</td>
                    <td className="td"><Badge color={u.role === "admin" ? "indigo" : u.role === "finance" ? "amber" : u.role === "region" ? "blue" : "violet"}>{ROLE_LABEL[u.role]}</Badge></td>
                    <td className="td">{u.region_code || "—"}</td>
                    <td className="td"><Badge color={u.status === "active" ? "green" : "red"}>{u.status === "active" ? "启用" : "停用"}</Badge></td>
                    <td className="td">
                      <form action={toggleUserAction}>
                        <input type="hidden" name="id" value={u.id} /><input type="hidden" name="status" value={u.status} />
                        <SubmitButton className="btn-ghost btn-sm">{u.status === "active" ? "停用" : "启用"}</SubmitButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <Panel title="角色权责说明">
            <div className="text-sm text-slate-600 space-y-2">
              <div><b>总部运营</b>：县域地图、订单引擎、工单中台、集市、一县一品、API 中心、合规中心、账号管理。</div>
              <div><b>总部财务</b>：订单台账、对账凭证导出、财务状态流转、合规审计查看。</div>
              <div><b>区县运营</b>：辖区商家/政企台账、工单推进、OPC 考核、县域资源库。</div>
              <div><b>OPC 创作者</b>：任务池、采集提交、AI 生成发起、素材普通分库；政企分库无权限。</div>
              <div><b>商家 / 政府单位</b>：无系统登录权限——商家由 OPC/区县代采素材并线上签约；政府客户提交产业资料、接收整套物料，由区县运营代操作。</div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
