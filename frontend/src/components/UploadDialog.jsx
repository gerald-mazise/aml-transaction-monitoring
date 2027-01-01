import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, UploadCloud, FileSpreadsheet, CheckCircle2, AlertTriangle } from "lucide-react";
import { api } from "../api.js";

export default function UploadDialog({ open, onClose, onUploaded }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const reset = () => {
    setFile(null);
    setBusy(false);
    setStatus(null);
    setError("");
  };

  const handleClose = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    setStatus("uploading");
    try {
      const res = await api.upload(file);
      setStatus("done");
      onUploaded?.(res);
      setTimeout(() => {
        reset();
        onClose();
      }, 1400);
    } catch (e) {
      setError(String(e.message || e));
      setStatus("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-strong w-full max-w-lg rounded-2xl p-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Upload Transaction Data
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  CSV with columns: Timestamp, From Bank, Account, To Bank,
                  Account_1, Amount Received, Payment Format, Is Laundering
                </p>
              </div>
              <button
                onClick={handleClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            <div
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.[0]) setFile(e.dataTransfer.files[0]);
              }}
              className="mt-5 cursor-pointer rounded-2xl border-2 border-dashed border-white/15 bg-white/5 p-8 text-center transition hover:border-sky-400/50 hover:bg-white/10"
            >
              <input
                ref={inputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              {file ? (
                <div className="flex flex-col items-center gap-2">
                  <FileSpreadsheet size={30} className="text-emerald-400" />
                  <p className="text-sm font-semibold text-white">{file.name}</p>
                  <p className="text-xs text-slate-400">
                    {(file.size / 1024 / 1024).toFixed(2)} MB · click to change
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <UploadCloud size={32} className="text-sky-400" />
                  <p className="text-sm font-semibold text-white">
                    Drop your CSV here or click to browse
                  </p>
                  <p className="text-xs text-slate-400">
                    The model retrains automatically on the new dataset
                  </p>
                </div>
              )}
            </div>

            {status === "done" && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                <CheckCircle2 size={16} /> Dataset processed and model retrained.
              </div>
            )}
            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span className="break-all">{error}</span>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={handleClose}
                disabled={busy}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/5 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={submit}
                disabled={!file || busy}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-violet-500 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Training…
                  </>
                ) : (
                  <>
                    <UploadCloud size={16} /> Upload & Retrain
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
