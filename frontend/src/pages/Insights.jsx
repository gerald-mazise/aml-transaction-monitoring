import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts";
import {
  PieChart as PieIcon,
  Layers,
  Wallet,
  AlertOctagon,
  Lightbulb,
} from "lucide-react";
import GlassCard from "../components/GlassCard.jsx";
import KpiCard from "../components/KpiCard.jsx";
import Loader from "../components/Loader.jsx";
import { useApp } from "../context.jsx";
import { api } from "../api.js";
import { fmtCurrency, fmtNum, fmtPct, CHART_GRID, CHART_AXIS } from "../utils.js";

const RECS = [
  "Concentrate investigator capacity on structuring: alerts just under the $10k reporting band represent the largest share of suspicious volume.",
  "Place the highest-risk accounts under enhanced due diligence (EDD) and review beneficial ownership.",
  "Audit cross-currency corridors — they consistently carry elevated risk and warrant extra KYC controls.",
  "Tune the alert threshold against investigation cost to balance precision and recall for the compliance team.",
  "Use SHAP explanations in SAR filings to strengthen audit defensibility and reduce review time.",
];

export default function Insights() {
  const { threshold, refreshKey } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    api
      .insights(threshold)
      .then((d) => !cancel && setData(d))
      .catch(() => {})
      .finally(() => !cancel && setLoading(false));
    return () => {
      cancel = true;
    };
  }, [threshold, refreshKey]);

  if (loading && !data) return <Loader label="Computing business insights…" />;
  if (!data) return null;

  if (data.empty) {
    return (
      <div className="space-y-5">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Business Insights
        </h1>
        <GlassCard className="p-10 text-center text-sm text-slate-400">
          No flagged transactions above the current threshold.
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Business Insights
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Commercial framing for the compliance committee — where risk and cost concentrate
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Flagged Volume Share"
          value={fmtPct(data.flagged_volume_share)}
          delta={`${fmtCurrency(data.flagged_volume)} of ${fmtCurrency(data.total_volume)}`}
          icon={Layers}
          delay={0}
        />
        <KpiCard
          label="Structuring Rate"
          value={fmtPct(data.structuring_rate)}
          delta="Alerts just under $10k"
          icon={AlertOctagon}
          accent="text-amber-400"
          delay={0.05}
        />
        <KpiCard
          label="Pareto Concentration"
          value={fmtPct(data.top10_pareto_share)}
          delta="Volume from top 10% accounts"
          icon={PieIcon}
          accent="text-violet-400"
          delay={0.1}
        />
        <KpiCard
          label="Est. Investigation Cost"
          value={fmtCurrency(data.est_investigation_cost)}
          delta={`$150 × ${fmtNum(data.flagged_count)} alerts`}
          icon={Wallet}
          accent="text-red-400"
          delay={0.15}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GlassCard className="p-5" delay={0.1}>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Risk by Payment Format
          </h3>
          <p className="text-xs text-slate-400">Average risk score per rail</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.by_format}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
                <XAxis
                  dataKey="format"
                  tick={{ fontSize: 10, fill: CHART_AXIS }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={50}
                />
                <YAxis tick={{ fontSize: 10, fill: CHART_AXIS }} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    background: "rgba(11,18,32,0.92)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="avg_risk" radius={[6, 6, 0, 0]}>
                  {data.by_format.map((_, i) => (
                    <Cell
                      key={i}
                      fill={["#38bdf8", "#818cf8", "#a78bfa", "#f472b6", "#fbbf24", "#4ade80", "#22d3ee"][i % 7]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-5" delay={0.15}>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Risk by Currency
          </h3>
          <p className="text-xs text-slate-400">Top currencies by average risk</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.by_currency} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: CHART_AXIS }} domain={[0, 100]} />
                <YAxis
                  type="category"
                  dataKey="currency"
                  width={80}
                  tick={{ fontSize: 10, fill: CHART_AXIS }}
                />
                <Tooltip
                  contentStyle={{
                    background: "rgba(11,18,32,0.92)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="avg_risk" radius={[0, 6, 6, 0]} fill="#a78bfa" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <GlassCard className="p-5 lg:col-span-2" delay={0.2}>
          <div className="mb-3 flex items-center gap-2">
            <Lightbulb size={16} className="text-amber-400" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Executive Recommendations
            </h3>
          </div>
          <ol className="space-y-2.5">
            {RECS.map((r, i) => (
              <li key={i} className="flex gap-3 text-xs leading-relaxed text-slate-400">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-gradient-to-br from-sky-500/20 to-violet-500/20 text-[10px] font-bold text-sky-300">
                  {i + 1}
                </span>
                {r}
              </li>
            ))}
          </ol>
        </GlassCard>

        <GlassCard className="p-5" delay={0.25}>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Top Risk Accounts
          </h3>
          <div className="mt-3 space-y-2">
            {data.top_accounts.slice(0, 8).map((a, i) => (
              <div
                key={a.account}
                className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2"
              >
                <span className="grid h-5 w-5 place-items-center rounded text-[10px] font-bold text-red-400">
                  {i + 1}
                </span>
                <span className="truncate font-mono text-[11px] text-slate-300">
                  {a.account}
                </span>
                <span className="ml-auto text-xs font-bold text-red-400">
                  {a.max_risk}
                </span>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
