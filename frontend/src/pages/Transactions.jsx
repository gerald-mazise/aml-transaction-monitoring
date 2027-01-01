import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Filter,
  Search,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import GlassCard from "../components/GlassCard.jsx";
import RiskBadge from "../components/RiskBadge.jsx";
import Loader from "../components/Loader.jsx";
import { useApp } from "../context.jsx";
import { api } from "../api.js";
import { fmtCurrency, fmtNum } from "../utils.js";

const PAGE_SIZE = 12;

export default function Transactions({ search: globalSearch }) {
  const { threshold, refreshKey } = useApp();
  const [data, setData] = useState({ rows: [], total: 0, page: 1, size: PAGE_SIZE });
  const [page, setPage] = useState(1);
  const [severity, setSeverity] = useState("All");
  const [source, setSource] = useState("Any");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    setSearch(globalSearch || "");
    setPage(1);
  }, [globalSearch]);

  useEffect(() => {
    setPage(1);
  }, [threshold, severity, source]);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    api
      .transactions({
        threshold,
        page,
        size: PAGE_SIZE,
        search,
        severity,
        detection_source: source,
      })
      .then((d) => !cancel && setData(d))
      .catch(() => {})
      .finally(() => !cancel && setLoading(false));
    return () => {
      cancel = true;
    };
  }, [threshold, page, severity, source, search, refreshKey]);

  const totalPages = Math.max(Math.ceil(data.total / PAGE_SIZE), 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Transaction Monitor
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {fmtNum(data.total)}{" "}
            {source !== "Any"
              ? `${source} transactions (all risk levels)`
              : "flagged transactions"}{" "}
            · click a row to inspect
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filter account/format"
              className="w-52 rounded-xl border border-white/10 bg-white/5 py-2 pl-8 pr-3 text-xs text-slate-200 placeholder:text-slate-500 outline-none focus:border-sky-400/50"
            />
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <Filter size={14} className="text-slate-400" />
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="bg-transparent text-xs text-slate-200 outline-none"
            >
              {["All", "Critical", "High", "Medium", "Low"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Source
            </span>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="bg-transparent text-xs text-slate-200 outline-none"
            >
              {["Any", "Both", "ML only", "Rules only"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <GlassCard className="overflow-hidden" hover={false} delay={0.05}>
        <div className="min-w-full overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">From → To</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">ML</th>
                <th className="px-4 py-3">Signals</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={8}>
                    <Loader label="Loading transactions…" />
                  </td>
                </tr>
              )}
              {!loading && data.rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-500">
                    No transactions above the current threshold.
                  </td>
                </tr>
              )}
              {!loading &&
                data.rows.map((r) => (
                  <tr
                    key={r.index}
                    onClick={() => setSelected(r)}
                    className="row-hover cursor-pointer border-b border-white/5"
                  >
                    <td className="px-4 py-3">
                      <span className="font-display font-bold text-red-400">
                        {r.risk_score}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <RiskBadge severity={r.severity} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-400">
                      {r.timestamp}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-[11px] text-slate-300">
                        {r.account}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        → {r.account_1}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-semibold text-slate-200">
                        {fmtCurrency(r.amount)}
                      </span>
                      <span className="ml-1 text-[10px] text-slate-500">
                        {r.currency}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {r.payment_format}
                    </td>
                    <td className="px-4 py-3 text-xs text-sky-400">
                      {(r.ml_prob * 100).toFixed(0)}%
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex max-w-[220px] flex-wrap gap-1">
                        {r.triggered.slice(0, 2).map((t) => (
                          <span
                            key={t}
                            className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300"
                          >
                            {t}
                          </span>
                        ))}
                        {r.triggered.length > 2 && (
                          <span className="rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-400">
                            +{r.triggered.length - 2}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-3">
          <p className="text-xs text-slate-500">
            Page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page <= 1}
              className="rounded-lg border border-white/10 p-1.5 text-slate-300 transition hover:bg-white/10 disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page >= totalPages}
              className="rounded-lg border border-white/10 p-1.5 text-slate-300 transition hover:bg-white/10 disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </GlassCard>

      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm"
            onClick={() => setSelected(null)}
          >
            <motion.div
              initial={{ x: 400 }}
              animate={{ x: 0 }}
              exit={{ x: 400 }}
              transition={{ type: "spring", damping: 30, stiffness: 260 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong h-full w-full max-w-md overflow-y-auto p-6"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-500">
                    Transaction #{selected.index}
                  </p>
                  <h2 className="font-display text-xl font-bold text-white">
                    Risk {selected.risk_score}{" "}
                    <span className="text-sm font-medium text-slate-400">
                      / 100
                    </span>
                  </h2>
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-3">
                <RiskBadge severity={selected.severity} />
              </div>

              <div className="mt-5 space-y-2.5 text-sm">
                {[
                  ["Timestamp", selected.timestamp],
                  ["From Bank", selected.from_bank],
                  ["From Account", selected.account],
                  ["To Bank", selected.to_bank],
                  ["To Account", selected.account_1],
                  ["Amount", `${fmtCurrency(selected.amount)} ${selected.currency}`],
                  ["Format", selected.payment_format],
                  ["ML Probability", `${(selected.ml_prob * 100).toFixed(1)}%`],
                  ["Rule Score", `${selected.rule_score} / 100`],
                  ["Detected by", selected.detection_source],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="flex justify-between border-b border-white/5 pb-2"
                  >
                    <span className="text-slate-400">{k}</span>
                    <span className="max-w-[60%] truncate text-right font-medium text-slate-200">
                      {String(v)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Triggered Signals
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selected.triggered.length ? (
                    selected.triggered.map((t) => (
                      <span
                        key={t}
                        className="rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] text-red-300"
                      >
                        {t}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">
                      No rule triggered
                    </span>
                  )}
                </div>
              </div>

              <Link
                to="/explain"
                state={{ index: selected.index }}
                onClick={() => setSelected(null)}
                className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-glow"
              >
                View SHAP Explanation <ArrowRight size={16} />
              </Link>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
