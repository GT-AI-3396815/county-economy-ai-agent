import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHeader, Panel, Badge, StatCard } from "@/components/ui";
import { saveApiConfigAction, retryApiAction } from "@/lib/actions";
import { SubmitButton, ApiTestPanel } from "@/components/client";
import { getApiConfig } from "@/lib/compliance";

export const dynamic = "force-dynamic";

export default async function ApiCenterPage() {
  await requireRole(["admin"]);
  const d = db();
  const cfg = getApiConfig();
  const logs = d.prepare("SELECT * FROM api_logs ORDER BY id DESC LIMIT 50").all() as any[];
  const stats = d.prepare(`SELECT kind, status, COUNT(*) c, ROUND(AVG(latency_ms)) avgLat, SUM(chars) chars FROM api_logs GROUP BY kind, status`).all() as any[];
  const totalOk = (d.prepare("SELECT COUNT(*) c FROM api_logs WHERE status='ok'").get() as any).c;
  const totalFail = (d.prepare("SELECT COUNT(*) c FROM api_logs WHERE status='fail'").get() as any).c;
  const estCost = (d.prepare("SELECT ROUND(COALESCE(SUM(est_cost),0),2) c FROM api_logs").get() as any).c;

  return (
    <div>
      <PageHeader title="⑨ 接口管理中心（光体 API）" desc="视觉设计员工的算力底座：数字人视频/海报批量生产通道。支持 OpenAI 兼容协议（如智谱 GLM），未配置时自动降级本地模板引擎，不影响交付。" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard label="通道状态" value={cfg.enabled ? "已启用" : "本地模板"} sub={cfg.enabled ? cfg.model : "未配置 Key，自动降级"} accent={cfg.enabled ? "emerald" : "amber"} />
        <StatCard label="调用成功 / 失败" value={`${totalOk} / ${totalFail}`} accent="indigo" />
        <StatCard label="平均耗时" value={`${stats[0]?.avgLat || 0} ms`} accent="violet" />
        <StatCard label="预估成本" value={`¥${estCost}`} sub="按字符估算" accent="rose" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="光体 API 配置" desc="普通物料走 standard 通道；政企物料自动切换 hd 高清通道">
          <form action={saveApiConfigAction} className="grid grid-cols-2 gap-3">
            <div className="col-span-2 flex items-center gap-2">
              <input type="checkbox" name="enabled" id="en" defaultChecked={!!cfg.enabled} className="w-4 h-4" />
              <label htmlFor="en" className="text-sm font-medium">启用实时模型通道（关闭则使用本地模板引擎）</label>
            </div>
            <div className="col-span-2"><label className="label">Base URL（OpenAI 兼容）</label><input name="base_url" defaultValue={cfg.base_url} className="input" /></div>
            <div><label className="label">API Key</label><input name="api_key" type="password" defaultValue={cfg.api_key} className="input" placeholder="sk-…" /></div>
            <div><label className="label">模型</label><input name="model" defaultValue={cfg.model} className="input" /></div>
            <div><label className="label">普通物料通道</label><select name="channel_normal" defaultValue={cfg.channel_normal} className="input"><option value="standard">standard 标准</option><option value="fast">fast 快速</option></select></div>
            <div><label className="label">政企高清通道</label><select name="channel_gov" defaultValue={cfg.channel_gov} className="input"><option value="hd">hd 高清</option><option value="uhd">uhd 超清</option></select></div>
            <div className="col-span-2"><label className="label">AI 数字水印文案</label><input name="watermark" defaultValue={cfg.watermark} className="input" /></div>
            <div className="col-span-2"><SubmitButton>保存配置</SubmitButton></div>
          </form>
        </Panel>

        <Panel title="连通性测试" desc="实时生成一条海报文案，验证链路（含失败自动降级与调用日志）">
          <ApiTestPanel />
          <div className="mt-4 text-xs text-slate-500 bg-slate-50 rounded-lg p-3 leading-relaxed">
            <b>对接说明：</b>填写 OpenAI 兼容的 Base URL 与 Key（如智谱开放平台 <code>https://open.bigmodel.cn/api/paas/v4</code> + 模型 <code>glm-4-flash</code>）。生成失败自动重试一次后降级模板引擎，全程记录调用日志、耗时与成本估算。
          </div>
        </Panel>
      </div>

      <Panel title="调用日志与流量监控" desc="失败可一键重试；全部调用计入审计">
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full">
            <thead><tr><th className="th">时间</th><th className="th">通道</th><th className="th">模型</th><th className="th">状态</th><th className="th">耗时</th><th className="th">字符</th><th className="th">成本</th><th className="th">错误</th><th className="th">操作</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="td text-xs">{l.ts}</td>
                  <td className="td"><Badge color={l.kind === "live" ? "green" : l.kind === "mock" ? "gray" : "blue"}>{l.kind}</Badge></td>
                  <td className="td text-xs">{l.model}</td>
                  <td className="td">{l.status === "ok" ? <Badge color="green">成功</Badge> : <Badge color="red">失败</Badge>}</td>
                  <td className="td">{l.latency_ms} ms</td>
                  <td className="td">{l.chars}</td>
                  <td className="td">¥{l.est_cost}</td>
                  <td className="td text-xs text-rose-500 max-w-40 truncate">{l.error}</td>
                  <td className="td">
                    {l.status === "fail" && !l.retried ? (
                      <form action={retryApiAction}><input type="hidden" name="id" value={l.id} /><SubmitButton className="btn-ghost btn-sm">重试</SubmitButton></form>
                    ) : l.retried ? <span className="text-xs text-slate-400">已重试</span> : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
