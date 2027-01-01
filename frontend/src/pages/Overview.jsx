import { useEffect, useState } from "react";
import {
  Activity,
  ShieldAlert,
  DollarSign,
  Target,
  ArrowUpRight,
  Cpu,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import GlassCard from "../components/GlassCard.jsx";
import KpiCard from "../components/KpiCard.jsx";
import Loader from "../components/Loader.jsx";
import { useApp } from "../context.jsx";
import { api } from "../api.js";
import {
  fmtCurrency,
  fmtNum,
  fmtPct,
  SEV_COLORS,
  CHART_GRID,
  CHART_AXIS,
} from "../utils.js";

const MODEL_COLORS = ["#38bdf8", "#a78bfa", "#4ade80"];

export default function Overview() {
  const { threshold, refreshKey } = useApp();
  const [data, setData] = useState(null);
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    Promise.all([api.overview(threshold), api.insights(threshold)])
      .then(([o, i]) => {
        if (cancel) return;
        setData(o);
        setInsights(i);
      })
      .catch(() => {})
      .finally(() => !cancel && setLoading(false));
    return () => {
      cancel = true;
    };
  }, [threshold, refreshKey]);

  if (loading && !data) return <Loader label="Loading executive overview…" />;
  if (!data) return null;

  const m = data.metrics || {};
  const severityData = Object.entries(data.severity_mix || {}).map(
    ([name, value]) => ({ name, value })
  );
  const perModel = Object.entries(m.per_model || {}).map(([name, v]) => ({
    name: name.replace("Random Forest", "Random Forest").replace("Logistic Regression", "Logistic"),
    pr_auc: v.pr_auc,
    roc_auc: v.roc_auc,
  }));

  const timeline = (insights?.timeline || []).map((t) => ({
    date: t.date?.slice(5),
    risk: t.avg_risk,
  }));

  const topAccounts = (insights?.top_accounts || []).slice(0, 6);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Executive Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time monitoring across {fmtNum(data.total_transactions)} transactions
            · source: {data.source}
          </p>
        </div>
        <div className="glass rounded-xl px-4 py-2 text-xs">
          <span className="text-slate-400">Threshold </span>
          <span className="font-bold text-sky-400">≥ {threshold}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Transactions"
          value={fmtNum(data.total_transactions)}
          delta="Monitored in real time"
          icon={Activity}
          delay={0}
        />
        <KpiCard
          label="Flagged Alerts"
          value={fmtNum(data.flagged)}
          delta={`Risk score ≥ ${threshold}`}
          icon={ShieldAlert}
          accent="text-red-400"
          delay={0.05}
        />
        <KpiCard
          label="Risk Exposure"
          value={fmtCurrency(data.risk_exposure)}
          delta="Flagged transaction volume"
          icon={DollarSign}
          accent="text-amber-400"
          delay={0.1}
        />
        <KpiCard
          label="PR-AUC"
          value={Number(m.pr_auc || 0).toFixed(3)}
          delta={`ROC-AUC ${Number(m.roc_auc || 0).toFixed(3)}`}
          icon={Target}
          accent="text-violet-400"
          delay={0.15}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <GlassCard className="p-5 lg:col-span-2" delay={0.1}>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Average Risk Over Time
              </h3>
              <p className="text-xs text-slate-400">
                Daily mean risk score of flagged transactions
              </p>
            </div>
            <ArrowUpRight size={16} className="text-sky-400" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeline}>
                <defs>
                  <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: CHART_AXIS }} minTickGap={30} />
                <YAxis tick={{ fontSize: 10, fill: CHART_AXIS }} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    background: "rgba(11,18,32,0.92)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  labelStyle={{ color: "#94a3b8" }}
                />
                <Area
                  type="monotone"
                  dataKey="risk"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  fill="url(#riskGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-5" delay={0.15}>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Alert Severity Mix
          </h3>
          <p className="text-xs text-slate-400">Distribution of flagged alerts</p>
          <div className="h-48">
            {severityData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={severityData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={3}
                  >
                    {severityData.map((e) => (
                      <Cell key={e.name} fill={SEV_COLORS[e.name] || "#38bdf8"} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "rgba(11,18,32,0.92)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full place-items-center text-xs text-slate-500">
                No alerts above threshold
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(data.severity_mix || {}).map(([k, v]) => (
              <div key={k} className="flex items-center gap-2 text-xs">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: SEV_COLORS[k] }}
                />
                <span className="text-slate-400">{k}</span>
                <span className="ml-auto font-semibold text-slate-200">
                  {fmtNum(v)}
                </span>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <GlassCard className="p-5" delay={0.2}>
          <div className="mb-3 flex items-center gap-2">
            <Cpu size={16} className="text-violet-400" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Ensemble Performance
            </h3>
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perModel} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} horizontal={false} />
                <XAxis type="number" domain={[0.9, 1]} tick={{ fontSize: 9, fill: CHART_AXIS }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={90}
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
                <Bar dataKey="pr_auc" radius={[0, 6, 6, 0]}>
                  {perModel.map((_, i) => (
                    <Cell key={i} fill={MODEL_COLORS[i % MODEL_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5">
            {Object.entries(m.per_model || {}).map(([name, v]) => (
              <div key={name} className="flex justify-between text-[11px]">
                <span className="text-slate-400">{name}</span>
                <span className="font-semibold text-slate-200">
                  PR-AUC {v.pr_auc}
                </span>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="p-5" delay={0.25}>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Model Health
          </h3>
          <p className="text-xs text-slate-400">Time-based validation split</p>
          <div className="mt-3 space-y-2.5">
            {[
              ["Precision", m.precision],
              ["Recall", m.recall],
              ["ROC-AUC", m.roc_auc],
            ].map(([label, val]) => (
              <div key={label}>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">{label}</span>
                  <span className="font-semibold text-slate-200">
                    {Number(val || 0).toFixed(3)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-500"
                    style={{ width: `${Math.min(Number(val || 0) * 100, 100)}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg bg-white/5 px-2.5 py-2">
                <p className="text-slate-400">Training rows</p>
                <p className="font-semibold text-slate-200">{fmtNum(m.train_rows)}</p>
              </div>
              <div className="rounded-lg bg-white/5 px-2.5 py-2">
                <p className="text-slate-400">Test rows</p>
                <p className="font-semibold text-slate-200">{fmtNum(m.test_rows)}</p>
              </div>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-5" delay={0.3}>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Highest-Risk Accounts
          </h3>
          <p className="text-xs text-slate-400">Top accounts by max risk score</p>
          <div className="mt-3 space-y-2">
            {topAccounts.length ? (
              topAccounts.map((a, i) => (
                <div
                  key={a.account}
                  className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2"
                >
                  <span className="grid h-6 w-6 place-items-center rounded-md bg-red-500/15 text-[11px] font-bold text-red-400">
                    {i + 1}
                  </span>
                  <span className="truncate font-mono text-xs text-slate-300">
                    {a.account}
                  </span>
                  <span className="ml-auto font-bold text-red-400">
                    {a.max_risk}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">No accounts above threshold.</p>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
