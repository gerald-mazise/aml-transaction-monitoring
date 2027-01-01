import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  ScrollText,
  Brain,
  GitCompare,
  Share2,
  TrendingUp,
  FileText,
  ShieldAlert,
  X,
} from "lucide-react";
import { motion } from "framer-motion";

export const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/transactions", label: "Transactions", icon: ScrollText },
  { to: "/explain", label: "Explainability", icon: Brain },
  { to: "/detection", label: "Model vs Rules", icon: GitCompare },
  { to: "/network", label: "Network", icon: Share2 },
  { to: "/insights", label: "Business Insights", icon: TrendingUp },
  { to: "/report", label: "Investigation", icon: FileText },
];

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-white/10 bg-ink-950/80 backdrop-blur-2xl transition-transform duration-300 lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-violet-500 shadow-glow">
              <ShieldAlert size={18} className="text-white" />
            </div>
            <div>
              <p className="font-display text-sm font-bold leading-tight text-white">
                AML ProtoType
              </p>
              <p className="text-[10px] uppercase tracking-wider text-slate-400">
                Compliance Suite
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-3 py-2">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Workspace
          </p>
          <nav className="space-y-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-gradient-to-r from-sky-500/20 to-violet-500/10 text-white shadow-inner"
                      : "text-slate-400 hover:bg-white/5 hover:text-white"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-sky-400 to-violet-500"
                      />
                    )}
                    <item.icon size={18} />
                    {item.label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="absolute bottom-0 w-full p-4">
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-sky-500/10 to-violet-500/10 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <span className="pulse-dot h-2 w-2 rounded-full bg-emerald-400" />
              Engine Online
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              Rules + ML ensemble · SHAP explainability
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
