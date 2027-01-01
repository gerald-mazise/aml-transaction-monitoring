import { motion } from "framer-motion";

export default function KpiCard({
  label,
  value,
  delta,
  icon: Icon,
  accent = "text-sky-400",
  delay = 0,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.4, 0, 0.2, 1] }}
      className="glass lift rounded-2xl p-5 relative overflow-hidden"
    >
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br from-sky-500/10 to-violet-500/10 blur-2xl" />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-400">
            {label}
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {value}
          </p>
          {delta && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{delta}</p>
          )}
        </div>
        {Icon && (
          <div className={`rounded-xl bg-white/5 p-2.5 ${accent}`}>
            <Icon size={18} />
          </div>
        )}
      </div>
    </motion.div>
  );
}
