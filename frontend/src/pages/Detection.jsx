import { useEffect, useMemo, useState } from "react";
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  ReferenceLine,
} from "recharts";
import { Cpu, ListChecks, GitMerge, Sparkles, Info } from "lucide-react";
import GlassCard from "../components/GlassCard.jsx";
import KpiCard from "../components/KpiCard.jsx";
import Loader from "../components/Loader.jsx";
import { useApp } from "../context.jsx";
import { api } from "../api.js";
import {
  fmtNum,
  fmtPct,
  DETECT_COLORS,
  CHART_GRID,
  CHART_AXIS,
  chartTooltipProps,
} from "../utils.js";

export default function Detection() {
  const { refreshKey } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    api
      .comparison(0.5)
      .then((d) => !cancel && setData(d))
      .catch(() => {})
      .finally(() => !cancel && setLoading(false));
    return () => {
      cancel = true;
    };
  }, [refreshKey]);

  const byCat = useMemo(() => {
    if (!data) return [];
    return [
      { name: "Both", value: data.both },
      { name: "ML only", value: data.ml_only },
      { name: "Rules only", value: data.rules_only },
    ];
  }, [data]);

  const scatterByCat = useMemo(() => {
    if (!data) return {};
    const groups = { Both: [], "ML only": [], "Rules only": [], Neither: [] };
    data.scatter.forEach((p) => groups[p.cat]?.push(p));
    return groups;
  }, [data]);

  if (loading && !data) return <Loader label="Comparing ML and rule engines…" />;
  if (!data) return null;

  const pctOf = (v) => (v / Math.max(data.total, 1));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Model vs Rules
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Where the ML ensemble and the rule engine agree — and what each catches alone
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="ML Flagged"
          value={fmtNum(data.ml_flagged)}
          delta={`prob ≥ ${data.ml_threshold}`}
          icon={Cpu}
          accent="text-sky-400"
          delay={0}
        />
        <KpiCard
          label="Rule Flagged"
          value={fmtNum(data.rule_flagged)}
          delta="At least one rule hit"
          icon={ListChecks}
          accent="text-amber-400"
          delay={0.05}
        />
        <KpiCard
          label="Flagged by Both"
          value={fmtNum(data.both)}
          delta={`${fmtPct(pctOf(data.both))} of transactions`}
          icon={GitMerge}
          accent="text-violet-400"
          delay={0.1}
        />
        <KpiCard
          label="Engine Agreement"
          value={fmtPct(data.agreement)}
          delta="Same verdict (both or neither)"
          icon={Sparkles}
          accent="text-emerald-400"
          delay={0.15}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 2x2 matrix */}
        <GlassCard className="p-5" delay={0.1}>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Detection Overlap Matrix
          </h3>
          <p className="text-xs text-slate-400">ML verdict vs rule verdict</p>
          <div className="mt-4 grid grid-cols-[auto_1fr_1fr] gap-2 text-center text-xs">
            <div />
            <div className="rounded-lg bg-white/5 py-2 font-semibold text-slate-300">
              Rules ✓
            </div>
            <div className="rounded-lg bg-white/5 py-2 font-semibold text-slate-300">
              Rules ✗
            </div>

            <div className="flex items-center justify-center rounded-lg bg-white/5 px-3 font-semibold text-slate-300">
              ML ✓
            </div>
            <MatrixCell
              label="Both"
              value={data.both}
              total={data.total}
              color={DETECT_COLORS.Both}
            />
            <MatrixCell
              label="ML only"
              value={data.ml_only}
              total={data.total}
              color={DETECT_COLORS["ML only"]}
            />

            <div className="flex items-center justify-center rounded-lg bg-white/5 px-3 font-semibold text-slate-300">
              ML ✗
            </div>
            <MatrixCell
              label="Rules only"
              value={data.rules_only}
              total={data.total}
              color={DETECT_COLORS["Rules only"]}
            />
            <MatrixCell
              label="Neither"
              value={data.neither}
              total={data.total}
              color={DETECT_COLORS.Neither}
            />
          </div>

          <div className="mt-4 rounded-xl border border-sky-500/20 bg-sky-500/5 p-3 text-[11px] leading-relaxed text-slate-300">
            <span className="font-semibold text-sky-300">ML-only</span> cases are the
            model's unique contribution — suspicious patterns rules miss.{" "}
            <span className="font-semibold text-amber-300">Rules-only</span> cases are
            deterministic red flags the model under-scored.
          </div>
        </GlassCard>

        {/* Donut */}
        <GlassCard className="p-5" delay={0.15}>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Flag Composition
          </h3>
          <p className="text-xs text-slate-400">How each flagged transaction was caught</p>
          <div className="mt-2 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={byCat}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={54}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {byCat.map((e) => (
                    <Cell key={e.name} fill={DETECT_COLORS[e.name]} />
                  ))}
                </Pie>
                <Tooltip {...chartTooltipProps} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {byCat.map((e) => (
              <div key={e.name} className="rounded-lg bg-white/5 px-2 py-2 text-center">
                <div className="flex items-center justify-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: DETECT_COLORS[e.name] }}
                  />
                  <span className="text-[10px] text-slate-400">{e.name}</span>
                </div>
                <p className="mt-1 font-display text-sm font-bold text-slate-200">
                  {fmtNum(e.value)}
                </p>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Scatter */}
      <GlassCard className="p-5" delay={0.2}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Risk Space: Rule Score vs ML Probability
            </h3>
            <p className="text-xs text-slate-400">
              Each dot is a transaction · top-right = both agree it is risky
            </p>
          </div>
          <Info size={16} className="text-slate-500" />
        </div>
        <div className="mt-3 h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
              <XAxis
                type="number"
                dataKey="x"
                name="Rule score"
                domain={[0, 100]}
                tick={{ fontSize: 10, fill: CHART_AXIS }}
                label={{ value: "Rule score", position: "insideBottom", offset: -4, fontSize: 10, fill: CHART_AXIS }}
              />
              <YAxis
                type="number"
                dataKey="y"
                name="ML probability"
                domain={[0, 1]}
                tick={{ fontSize: 10, fill: CHART_AXIS }}
                label={{ value: "ML prob", angle: -90, position: "insideLeft", fontSize: 10, fill: CHART_AXIS }}
              />
              <ZAxis range={[14, 14]} />
              <ReferenceLine y={0.5} stroke="rgba(148,163,184,0.4)" strokeDasharray="4 4" />
              <Tooltip {...chartTooltipProps} />
              {["Both", "ML only", "Rules only", "Neither"].map((cat) => (
                <Scatter
                  key={cat}
                  name={cat}
                  data={scatterByCat[cat]}
                  fill={DETECT_COLORS[cat]}
                  fillOpacity={0.55}
                />
              ))}
            </ScatterChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
          {["Both", "ML only", "Rules only", "Neither"].map((c) => (
            <span key={c} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: DETECT_COLORS[c] }} />
              {c}
            </span>
          ))}
        </div>
      </GlassCard>

      {/* Rule breakdown */}
      <GlassCard className="p-5" delay={0.25}>
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
          Rule Trigger Volume
        </h3>
        <p className="text-xs text-slate-400">How often each rule fires across the dataset</p>
        <div className="mt-3 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data.rule_counts}
              layout="vertical"
              margin={{ left: 10, right: 30 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: CHART_AXIS }} />
              <YAxis
                type="category"
                dataKey="rule"
                width={140}
                tick={{ fontSize: 10, fill: CHART_AXIS }}
              />
              <Tooltip {...chartTooltipProps} />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} fill="#38bdf8" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>

      <GlassCard className="p-4" hover={false} delay={0.3}>
        <p className="text-xs leading-relaxed text-slate-400">
          <span className="font-semibold text-slate-200">Reading the comparison:</span>{" "}
          the ML ensemble fired on {fmtNum(data.ml_flagged)} transactions and the rule
          engine on {fmtNum(data.rule_flagged)}; {fmtNum(data.both)} were caught by both.{" "}
          The ML engine uniquely surfaced {fmtNum(data.ml_only)} cases the rules missed,
          while the rules uniquely flagged {fmtNum(data.rules_only)} the model scored low
          — a strong argument for running both rather than either alone.
        </p>
      </GlassCard>
    </div>
  );
}

function MatrixCell({ label, value, total, color }) {
  return (
    <div
      className="rounded-lg border p-3"
      style={{ borderColor: `${color}55`, background: `${color}14` }}
    >
      <p className="text-[10px] uppercase tracking-wide" style={{ color }}>
        {label}
      </p>
      <p className="mt-1 font-display text-lg font-bold text-slate-100">
        {fmtNum(value)}
      </p>
      <p className="text-[10px] text-slate-400">
        {((value / Math.max(total, 1)) * 100).toFixed(1)}%
      </p>
    </div>
  );
}
