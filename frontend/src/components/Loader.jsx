export default function Loader({ label = "Loading…" }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20">
      <div className="relative">
        <div className="h-12 w-12 rounded-full border-2 border-sky-400/20" />
        <div className="absolute inset-0 h-12 w-12 animate-spin rounded-full border-2 border-transparent border-t-sky-400" />
      </div>
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  );
}
