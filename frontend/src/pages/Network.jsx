import { useEffect, useMemo, useState } from "react";
import { Share2, Users, GitBranch, ShieldAlert } from "lucide-react";
import GlassCard from "../components/GlassCard.jsx";
import KpiCard from "../components/KpiCard.jsx";
import Loader from "../components/Loader.jsx";
import { useApp } from "../context.jsx";
import { api } from "../api.js";
import { fmtNum } from "../utils.js";

function riskColor(r) {
  if (r >= 80) return "#f87171";
  if (r >= 60) return "#fbbf24";
  if (r >= 40) return "#38bdf8";
  return "#4ade80";
}

export default function Network() {
  const { threshold, refreshKey } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    api
      .network(threshold, 220)
      .then((d) => !cancel && setData(d))
      .catch(() => {})
      .finally(() => !cancel && setLoading(false));
    return () => {
      cancel = true;
    };
  }, [threshold, refreshKey]);

  const stats = useMemo(() => {
    if (!data) return { nodes: 0, edges: 0, critical: 0, avgRisk: 0 };
    const nodes = data.nodes || [];
    const critical = nodes.filter((n) => n.risk >= 80).length;
    const avg = nodes.length
      ? nodes.reduce((s, n) => s + n.risk, 0) / nodes.length
      : 0;
    return {
      nodes: data.node_count || nodes.length,
      edges: data.edge_count || (data.edges || []).length,
      critical,
      avgRisk: avg.toFixed(0),
    };
  }, [data]);

  const nodeMap = useMemo(() => {
    const m = {};
    (data?.nodes || []).forEach((n) => (m[n.id] = n));
    return m;
  }, [data]);

  if (loading && !data) return <Loader label="Building account network…" />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Account Network
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Connected accounts through repeated transfers — spot mule rings and layering
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Accounts" value={fmtNum(stats.nodes)} icon={Users} delay={0} />
        <KpiCard
          label="Connections"
          value={fmtNum(stats.edges)}
          icon={GitBranch}
          accent="text-violet-400"
          delay={0.05}
        />
        <KpiCard
          label="Critical Nodes"
          value={fmtNum(stats.critical)}
          icon={ShieldAlert}
          accent="text-red-400"
          delay={0.1}
        />
        <KpiCard
          label="Avg Node Risk"
          value={stats.avgRisk}
          icon={Share2}
          accent="text-amber-400"
          delay={0.15}
        />
      </div>

      <GlassCard className="relative p-2" hover={false}>
        <div className="relative h-[560px] w-full">
          {data && data.nodes.length ? (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="xMidYMid meet"
              className="h-full w-full"
            >
              {(data.edges || []).map((e, i) => {
                const a = nodeMap[e.source];
                const b = nodeMap[e.target];
                if (!a || !b) return null;
                return (
                  <line
                    key={i}
                    x1={a.x * 100}
                    y1={a.y * 100}
                    x2={b.x * 100}
                    y2={b.y * 100}
                    stroke="rgba(148,163,184,0.18)"
                    strokeWidth={0.12 + Math.min(e.weight, 4) * 0.05}
                  />
                );
              })}
              {(data.nodes || []).map((n) => {
                const r = 0.7 + Math.min(n.degree, 6) * 0.35;
                return (
                  <g key={n.id}>
                    <circle
                      cx={n.x * 100}
                      cy={n.y * 100}
                      r={r * 1.9}
                      fill={riskColor(n.risk)}
                      opacity={0.12}
                    />
                    <circle
                      cx={n.x * 100}
                      cy={n.y * 100}
                      r={r}
                      fill={riskColor(n.risk)}
                      stroke="rgba(255,255,255,0.6)"
                      strokeWidth={0.08}
                      className="cursor-pointer transition-opacity hover:opacity-80"
                      onMouseEnter={(e) =>
                        setHover({
                          id: n.id,
                          risk: n.risk,
                          degree: n.degree,
                          x: e.clientX,
                          y: e.clientY,
                        })
                      }
                      onMouseLeave={() => setHover(null)}
                    />
                  </g>
                );
              })}
            </svg>
          ) : (
            <div className="grid h-full place-items-center text-sm text-slate-500">
              No network connections above the current threshold.
            </div>
          )}

          {hover && (
            <div
              className="glass-strong pointer-events-none fixed z-50 rounded-xl px-3 py-2 text-xs"
              style={{ left: hover.x + 12, top: hover.y + 12 }}
            >
              <p className="font-mono font-semibold text-white">{hover.id}</p>
              <p className="text-slate-400">
                Risk <span className="font-bold text-red-400">{hover.risk}</span> ·
                connections {hover.degree}
              </p>
            </div>
          )}

          <div className="glass absolute bottom-4 left-4 rounded-xl px-3 py-2">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Risk legend
            </p>
            <div className="flex items-center gap-3 text-[10px]">
              {[
                ["Critical", "#f87171"],
                ["High", "#fbbf24"],
                ["Medium", "#38bdf8"],
                ["Low", "#4ade80"],
              ].map(([label, color]) => (
                <span key={label} className="flex items-center gap-1 text-slate-300">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: color }}
                  />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="p-4" hover={false} delay={0.1}>
        <p className="text-xs leading-relaxed text-slate-400">
          <span className="font-semibold text-slate-200">How to read:</span> each node
          is an account and each line a transfer. Node colour encodes risk, size encodes
          connectivity. Dense clusters of red nodes are prime candidates for
          money-mule rings or layering chains and should be escalated for enhanced due
          diligence.
        </p>
      </GlassCard>
    </div>
  );
}
