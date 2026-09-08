"use client";
import { useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";

export interface MapPoint { id: number; name: string; x: number; y: number; p: number; h: number }
export interface MapProvince { name: string; d: string }

const HEAT_COLORS = ["#38bdf8", "#34d399", "#fbbf24", "#f472b6"];
const HEAT_LABELS = ["已建档", "重点县域", "已有订单", "政企项目"];

export default function ChinaMap({ provinces, points, activeProvince, activeId }: {
  provinces: MapProvince[];
  points: MapPoint[];
  activeProvince?: string;
  activeId?: number;
}) {
  const router = useRouter();
  const svgRef = useRef<SVGSVGElement>(null);
  const [vb, setVb] = useState({ x: 0, y: 0, w: 1000, h: 625 });
  const [hover, setHover] = useState<{ name: string; province: string } | null>(null);
  const drag = useRef<{ sx: number; sy: number; vx: number; vy: number; moved?: boolean } | null>(null);
  const [metric, setMetric] = useState(0); // 0建档 1重点 2订单 3政企

  const filtered = useMemo(() => points.filter((pt) => pt.h >= metric), [points, metric]);

  function svgPoint(e: React.MouseEvent, el: SVGSVGElement) {
    const rect = el.getBoundingClientRect();
    return {
      x: vb.x + ((e.clientX - rect.left) / rect.width) * vb.w,
      y: vb.y + ((e.clientY - rect.top) / rect.height) * vb.h,
    };
  }
  function onWheel(e: React.WheelEvent) {
    e.preventDefault();
    const el = svgRef.current; if (!el) return;
    const pt = svgPoint(e as any, el);
    const factor = e.deltaY > 0 ? 1.18 : 0.85;
    const nw = Math.min(1000, Math.max(120, vb.w * factor));
    const nh = nw * 0.625;
    const cx = pt.x - (pt.x - vb.x) * (nw / vb.w);
    const cy = pt.y - (pt.y - vb.y) * (nh / vb.h);
    setVb({ x: Math.max(0, Math.min(1000 - nw, cx)), y: Math.max(0, Math.min(625 - nh, cy)), w: nw, h: nh });
  }
  function zoom(f: number) {
    const nw = Math.min(1000, Math.max(120, vb.w * f));
    const nh = nw * 0.625;
    setVb({ x: Math.max(0, Math.min(1000 - nw, vb.x + (vb.w - nw) / 2)), y: Math.max(0, Math.min(625 - nh, vb.y + (vb.h - nh) / 2)), w: nw, h: nh });
  }
  function onDown(e: React.MouseEvent) {
    drag.current = { sx: e.clientX, sy: e.clientY, vx: vb.x, vy: vb.y };
  }
  function onMove(e: React.MouseEvent) {
    if (!drag.current || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const dx = ((e.clientX - drag.current.sx) / rect.width) * vb.w;
    const dy = ((e.clientY - drag.current.sy) / rect.height) * vb.h;
    setVb((v) => ({ ...v, x: Math.max(0, Math.min(1000 - v.w, drag.current!.vx - dx)), y: Math.max(0, Math.min(625 - v.h, drag.current!.vy - dy)) }));
    drag.current.moved = true;
  }
  function onUp() { setTimeout(() => { drag.current = null; }, 0); }

  const r = vb.w < 300 ? 2.6 : vb.w < 550 ? 2.0 : vb.w < 800 ? 1.6 : 1.3;

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-700/40" style={{ background: "#0a1430" }}>
      <div className="cai-grid-bg absolute inset-0 pointer-events-none" />
      <svg
        ref={svgRef} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="w-full block cursor-grab active:cursor-grabbing select-none"
        style={{ aspectRatio: "1000/625" }}
        onWheel={onWheel} onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={() => { onUp(); setHover(null); }}
      >
        <defs>
          <radialGradient id="sea" cx="50%" cy="42%" r="75%">
            <stop offset="0%" stopColor="#0f1d42" />
            <stop offset="100%" stopColor="#060c1c" />
          </radialGradient>
        </defs>
        <rect x={0} y={0} width={1000} height={625} fill="url(#sea)" />
        {provinces.map((pv) => {
          const active = activeProvince && activeProvince === pv.name.replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/, "");
          return (
            <path key={pv.name} d={pv.d} fill={active ? "#1e3266" : "#13224d"} stroke="rgba(148,163,184,0.35)" strokeWidth={vb.w > 500 ? 0.7 : 0.4} />
          );
        })}
        {filtered.map((pt) => (
          <circle key={pt.id} cx={pt.x} cy={pt.y} r={activeId === pt.id ? r * 2.2 : r}
            fill={HEAT_COLORS[pt.h]} fillOpacity={activeId === pt.id ? 1 : 0.85}
            stroke={activeId === pt.id ? "#fff" : "none"} strokeWidth={0.8}
            className="cursor-pointer transition-all"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); if (!drag.current?.moved) router.push(`/console/map/${pt.id}`); }}
            onMouseEnter={(e) => { e.stopPropagation(); setHover({ name: pt.name, province: provinces[pt.p]?.name || "" }); }}
          />
        ))}
        {activeId && (() => {
          const pt = points.find((x) => x.id === activeId);
          if (!pt) return null;
          return <circle cx={pt.x} cy={pt.y} r={r * 3.4} fill="none" stroke="#fbbf24" strokeWidth={1} strokeDasharray="2 1.4"><animate attributeName="r" values={`${r * 2.2};${r * 4.4};${r * 2.2}`} dur="1.8s" repeatCount="indefinite" /><animate attributeName="opacity" values="0.9;0.1;0.9" dur="1.8s" repeatCount="indefinite" /></circle>;
        })()}
      </svg>

      {/* 悬浮提示 */}
      {hover && (
        <div className="absolute top-3 left-3 bg-slate-900/85 text-white text-xs rounded-lg px-3 py-2 border border-slate-600 pointer-events-none">
          <b>{hover.name}</b><span className="text-slate-400 ml-1.5">{hover.province}</span>
        </div>
      )}
      {/* 缩放与图例 */}
      <div className="absolute top-3 right-3 flex flex-col gap-1">
        {[["＋", () => zoom(0.7)], ["－", () => zoom(1.4)], ["⌂", () => setVb({ x: 0, y: 0, w: 1000, h: 625 })]].map(([label, fn], i) => (
          <button key={i} onClick={fn as () => void} className="w-8 h-8 rounded-md bg-slate-800/80 hover:bg-indigo-600 text-white text-sm border border-slate-600">{label as string}</button>
        ))}
      </div>
      <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2.5 text-[11px] text-slate-300 bg-slate-900/70 rounded-lg px-3 py-1.5 border border-slate-700">
        {HEAT_LABELS.map((label, i) => (
          <button key={label} onClick={() => setMetric(i)} className={`flex items-center gap-1 ${metric === i ? "text-white font-semibold" : ""}`}>
            <span className="w-2 h-2 rounded-full" style={{ background: HEAT_COLORS[i] }} />{label}
          </button>
        ))}
        <span className="text-slate-500">| 滚轮缩放 · 拖拽平移 · 点击点位查看档案</span>
      </div>
      <div className="absolute bottom-3 right-3 text-[11px] text-slate-400">
        点位 {filtered.length} / 1836
      </div>
    </div>
  );
}
