import { useEffect, useMemo, useState } from "react";
import { FileText, Download, ClipboardCheck, ShieldCheck } from "lucide-react";
import GlassCard from "../components/GlassCard.jsx";
import RiskBadge from "../components/RiskBadge.jsx";
import Loader from "../components/Loader.jsx";
import { useApp } from "../context.jsx";
import { api } from "../api.js";
import { fmtCurrency } from "../utils.js";

export default function Report() {
  const { threshold, refreshKey } = useApp();
  const [list, setList] = useState([]);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    api
      .transactions({ threshold, page: 1, size: 200, search: "", severity: "All" })
      .then((d) => {
        if (cancel) return;
        setList(d.rows);
        if (d.rows.length) setSelected((prev) => prev ?? d.rows[0].index);
      })
      .catch(() => {})
      .finally(() => !cancel && setLoading(false));
    return () => {
      cancel = true;
    };
  }, [threshold, refreshKey]);

  useEffect(() => {
    if (selected == null) return;
    let cancel = false;
    api
      .transaction(selected)
      .then((d) => {
        if (cancel) return;
        setDetail(d);
        setNotes(
          `Transaction #${d.index} flagged by the rules + ML ensemble with a risk score of ${d.risk_score}/100. Key indicators: ${
            d.triggered.join(", ") || "none"
          }. Recommend verifying counterparty identity and source of funds before filing.`
        );
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [selected]);

  const caseId = useMemo(
    () =>
      `AML-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${selected ?? "0"}`,
    [selected]
  );

  const download = () => {
    if (selected == null) return;
    const url = api.reportUrl(selected, notes);
    const a = document.createElement("a");
    a.href = url;
    a.download = `AML_Report_${selected}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  if (loading && !list.length) return <Loader label="Preparing investigation workspace…" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Investigation Report
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Draft a SAR-style report for the compliance officer
          </p>
        </div>
        <select
          value={selected ?? ""}
          onChange={(e) => setSelected(Number(e.target.value))}
          className="max-w-sm rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-200 outline-none focus:border-sky-400/50"
        >
          {list.map((r) => (
            <option key={r.index} value={r.index}>
              #{r.index} · risk {r.risk_score} · {fmtCurrency(r.amount)} {r.currency}
            </option>
          ))}
        </select>
      </div>

      {!detail ? (
        <GlassCard className="p-10 text-center text-sm text-slate-400">
          No flagged transactions available at this threshold.
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <GlassCard className="p-6 lg:col-span-3" delay={0.05}>
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-violet-500">
                  <FileText size={16} className="text-white" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-white">
                    Suspicious Activity Report
                  </p>
                  <p className="text-[11px] text-slate-400">Case {caseId}</p>
                </div>
              </div>
              <RiskBadge severity={detail.severity} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
              {[
                ["Transaction", `#${detail.index}`],
                ["Timestamp", detail.timestamp],
                ["From Bank", detail.from_bank],
                ["From Account", detail.account],
                ["To Bank", detail.to_bank],
                ["To Account", detail.account_1],
                ["Amount", `${fmtCurrency(detail.amount)} ${detail.currency}`],
                ["Payment Format", detail.payment_format],
                ["Risk Score", `${detail.risk_score} / 100`],
                ["ML Probability", `${(detail.ml_prob * 100).toFixed(1)}%`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-white/5 py-1.5 text-xs">
                  <span className="text-slate-400">{k}</span>
                  <span className="max-w-[60%] truncate text-right font-medium text-slate-200">
                    {String(v)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Triggered Signals
              </p>
              <div className="flex flex-wrap gap-1.5">
                {detail.triggered.length ? (
                  detail.triggered.map((t) => (
                    <span
                      key={t}
                      className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-300"
                    >
                      {t}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">None</span>
                )}
              </div>
            </div>

            <div className="mt-5">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Investigator Notes
              </p>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                className="w-full resize-none rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-200 outline-none focus:border-sky-400/50"
              />
            </div>
          </GlassCard>

          <div className="space-y-4 lg:col-span-2">
            <GlassCard className="p-5" delay={0.1}>
              <div className="flex items-center gap-2">
                <ClipboardCheck size={16} className="text-sky-400" />
                <h3 className="font-display text-sm font-bold text-white">
                  Recommended Next Steps
                </h3>
              </div>
              <ol className="mt-3 space-y-2 text-xs text-slate-400">
                {[
                  "Freeze affected accounts pending review.",
                  "Verify counterparty identities and source of funds.",
                  "File SAR if structured layering is confirmed.",
                  "Escalate to the MLRO for amounts above $10k equivalent.",
                  "Document the investigation outcome in the case system.",
                ].map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-white/5 text-[10px] font-bold text-sky-300">
                      {i + 1}
                    </span>
                    {s}
                  </li>
                ))}
              </ol>
            </GlassCard>

            <GlassCard className="p-5" delay={0.15}>
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-400" />
                <h3 className="font-display text-sm font-bold text-white">
                  Export
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Generate a signed-ready PDF with transaction details, risk drivers and
                your notes.
              </p>
              <button
                onClick={download}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110"
              >
                <Download size={16} /> Download PDF Report
              </button>
            </GlassCard>
          </div>
        </div>
      )}
    </div>
  );
}
