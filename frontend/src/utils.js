export function fmtCurrency(x) {
  const n = Number(x) || 0;
  if (Math.abs(n) >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

export function fmtNum(x) {
  return (Number(x) || 0).toLocaleString();
}

export function fmtPct(x, digits = 1) {
  return `${((Number(x) || 0) * 100).toFixed(digits)}%`;
}

export const SEV_COLORS = {
  Critical: "#f87171",
  High: "#fbbf24",
  Medium: "#38bdf8",
  Low: "#4ade80",
};

export const CHART_GRID = "rgba(148,163,184,0.15)";
export const CHART_AXIS = "#94a3b8";

export const DETECT_COLORS = {
  Both: "#a78bfa",
  "ML only": "#38bdf8",
  "Rules only": "#fbbf24",
  Neither: "#64748b",
};

// Shared Recharts tooltip styling. The dark surface with light text reads
// correctly in BOTH themes, and cursor:false removes the grey hover shadow
// that otherwise appears behind hovered bars.
export const chartTooltipProps = {
  cursor: false,
  contentStyle: {
    background: "rgba(11,18,32,0.95)",
    border: "1px solid rgba(255,255,255,0.14)",
    borderRadius: 12,
    fontSize: 12,
    color: "#e2e8f0",
    boxShadow: "0 10px 28px rgba(2,8,23,0.45)",
  },
  labelStyle: { color: "#94a3b8", fontWeight: 600, marginBottom: 4 },
  itemStyle: { color: "#e2e8f0" },
};
