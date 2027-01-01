import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
  CartesianGrid,
} from "recharts";
import { Brain, Info, Sparkles } from "lucide-react";
import GlassCard from "../components/GlassCard.jsx";
import RiskBadge from "../components/RiskBadge.jsx";
import Loader from "../components/Loader.jsx";
import { useApp } from "../context.jsx";
import { api } from "../api.js";
import { fmtCurrency, CHART_GRID, CHART_AXIS } from "../utils.js";

const PRETTY = {
  amount: "Amount",
  amt_log: "Amount (log)",
  amt_zscore: "Amount z-score",
  hour: "Hour of day",
  dow: "Day of week",
  is_weekend: "Weekend flag",
  is_offhours: "Off-hours flag",
  structuring_flag: "Structuring (<$10k)",
  cross_bank: "Cross-bank",
  cross_currency: "Cross-currency",
  pf_code: "Payment format",
  cur_code: "Currency",
  account_tx_24h: "Daily velocity",
  account_amt_24h: "Daily volume",
};

export default function Explain() {
  const { threshold, refreshKey } = useApp();
  const location = useLocation();
  const preset = location.state?.index;

  const [list, setList] = useState([]);
  const [selected, setSelected] = useState(preset || null);
  const [detail, setDetail] = useState(null);
  const [explain, setExplain] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancel = false;
    api
      .transactions({ threshold, page: 1, size: 100, search: "", severity: "All" })
      .then((d) => {
        if (cancel) return;
        setList(d.rows);
        if (!preset && d.rows.length) setSelected(d.rows[0].index);
        if (preset && !d.rows.find((r) => r.index === preset)) {
          setSelected(d.rows[0]?.index ?? null);
        }
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [threshold, refreshKey]);

  useEffect(() => {
    if (selected == null) return;
    let cancel = false;
    setLoading(true);
    Promise.all([api.transaction(selected), api.explain(selected)])
      .then(([d, e]) => {
        if (cancel) return;
        setDetail(d);
        setExplain(e);
      })
      .catch(() => {})
      .finally(() => !cancel && setLoading(false));
    return () => {
      cancel = true;
    };
  }, [selected]);

  const chartData = (explain?.contributions || [])
    .map((c) => ({
      name: PRETTY[c.feature] || c.feature,
      value: c.value,
    }))
    .reverse();

  const positive = (explain?.contributions || []).filter((c) => c.value > 0).slice(0, 3);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Explainability
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            SHAP decomposition — exactly why the model flagged each transaction
          </p>
        </div>
        <select
          value={selected ?? ""}
          onChange={(e) => setSelected(Number(e.target.value))}
          className="max-w-xs rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-200 outline-none focus:border-sky-400/50"
        >
          {list.map((r) => (
            <option key={r.index} value={r.index}>
              #{r.index} · risk {r.risk_score} · {fmtCurrency(r.amount)}
            </option>
          ))}
        </select>
      </div>

      {!detail && <Loader label="Loading transaction…" />}

      {detail && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <GlassCard className="p-5" delay={0.05}>
            <div className="flex items-center gap-2">
              <Brain size={16} className="text-violet-400" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Transaction Detail
              </h3>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div className="font-display text-3xl font-bold text-red-400">
                {detail.risk_score}
              </div>
              <div>
                <RiskBadge severity={detail.severity} />
                <p className="mt-1 text-[11px] text-slate-400">Risk score / 100</p>
              </div>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              {[
                ["Timestamp", detail.timestamp],
                ["From", `${detail.from_bank} · ${detail.account}`],
                ["To", `${detail.to_bank} · ${detail.account_1}`],
                ["Amount", `${fmtCurrency(detail.amount)} ${detail.currency}`],
                ["Format", detail.payment_format],
                ["ML Probability", `${(detail.ml_prob * 100).toFixed(1)}%`],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex justify-between border-b border-white/5 pb-1.5"
                >
                  <span className="text-slate-400">{k}</span>
                  <span className="max-w-[60%] truncate text-right font-medium text-slate-200">
                    {String(v)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {detail.triggered.map((t) => (
                <span
                  key={t}
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-300"
                >
                  {t}
                </span>
              ))}
            </div>
          </GlassCard>

          <GlassCard className="p-5 lg:col-span-2" delay={0.1}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-sky-400" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  SHAP Feature Contributions
                </h3>
              </div>
              <span className="text-[11px] text-slate-500">
                red → increases risk · blue → decreases
              </span>
            </div>
            <div className="mt-4 h-72">
              {chartData.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ left: 10, right: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: CHART_AXIS }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={120}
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
                    <ReferenceLine x={0} stroke="rgba(148,163,184,0.4)" />
                    <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                      {chartData.map((e, i) => (
                        <Cell
                          key={i}
                          fill={e.value > 0 ? "#f87171" : "#38bdf8"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center text-sm text-slate-500">
                  No SHAP data available
                </div>
              )}
            </div>
          </GlassCard>
        </div>
      )}

      <GlassCard className="p-5" delay={0.15} hover={false}>
        <div className="flex items-start gap-2">
          <Info size={16} className="mt-0.5 shrink-0 text-sky-400" />
          <div className="text-sm text-slate-400">
            <p className="font-semibold text-slate-200">How to read this</p>
            <ul className="mt-1.5 space-y-1 text-xs leading-relaxed">
              <li>
                <span className="font-semibold text-red-400">Red bars</span> push the
                risk score up — these are the suspicious drivers.
              </li>
              <li>
                <span className="font-semibold text-sky-400">Blue bars</span> push the
                risk score down — mitigating factors.
              </li>
              <li>
                The longest bar is the single biggest driver of the model's decision,
                giving compliance officers an auditable "why".
              </li>
              {positive.length > 0 && (
                <li className="pt-1 text-slate-300">
                  Top drivers:{" "}
                  <span className="font-semibold text-white">
                    {positive.map((p) => PRETTY[p.feature] || p.feature).join(", ")}
                  </span>
                </li>
              )}
            </ul>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
