import { useState } from "react";
import { Menu, Sun, Moon, Upload, Search } from "lucide-react";
import { useTheme } from "../theme.jsx";
import { useApp } from "../context.jsx";

export default function Topbar({ onMenu, onUpload, onSearch }) {
  const { theme, toggle } = useTheme();
  const { threshold, setThreshold } = useApp();
  const [q, setQ] = useState("");

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-ink-950/70 px-4 py-3 backdrop-blur-2xl">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenu}
          className="rounded-lg p-2 text-slate-400 hover:bg-white/10 lg:hidden"
        >
          <Menu size={20} />
        </button>

        <div className="relative flex-1 max-w-md">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              onSearch?.(e.target.value);
            }}
            placeholder="Search account, format…"
            className="w-full rounded-xl border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm text-slate-200 placeholder:text-slate-500 outline-none transition focus:border-sky-400/50 focus:bg-white/10"
          />
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Risk ≥
            </span>
            <input
              type="range"
              min="0"
              max="100"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="h-1 w-24 cursor-pointer accent-sky-400"
            />
            <span className="w-7 text-center text-sm font-bold text-sky-400">
              {threshold}
            </span>
          </div>
        </div>

        <button
          onClick={toggle}
          className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-300 transition hover:bg-white/10"
          title="Toggle theme"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <button
          onClick={onUpload}
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110"
        >
          <Upload size={16} />
          <span className="hidden sm:inline">Upload CSV</span>
        </button>
      </div>
    </header>
  );
}
