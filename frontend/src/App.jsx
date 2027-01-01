import { useEffect, useState } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Sidebar from "./components/Sidebar.jsx";
import Topbar from "./components/Topbar.jsx";
import UploadDialog from "./components/UploadDialog.jsx";
import { AppProvider, useApp } from "./context.jsx";
import { api } from "./api.js";
import Overview from "./pages/Overview.jsx";
import Transactions from "./pages/Transactions.jsx";
import Explain from "./pages/Explain.jsx";
import Detection from "./pages/Detection.jsx";
import Network from "./pages/Network.jsx";
import Insights from "./pages/Insights.jsx";
import Report from "./pages/Report.jsx";

function Shell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [boot, setBoot] = useState("checking"); // checking | ready | error
  const [bootError, setBootError] = useState("");
  const location = useLocation();
  const { threshold, refresh, setSource } = useApp();

  useEffect(() => {
    let cancelled = false;
    let tries = 0;
    async function check() {
      try {
        const h = await api.health();
        if (cancelled) return;
        if (h.ready) {
          setBoot("ready");
          api.overview(threshold).then((o) => setSource(o.source)).catch(() => {});
        } else if (h.error) {
          setBootError(h.error);
          setBoot("error");
        } else {
          tries += 1;
          setTimeout(check, 2000);
        }
      } catch (e) {
        if (cancelled) return;
        tries += 1;
        if (tries > 30) {
          setBootError("Cannot reach backend at /api. Is the FastAPI server running?");
          setBoot("error");
        } else {
          setTimeout(check, 2000);
        }
      }
    }
    check();
    return () => {
      cancelled = true;
    };
  }, []);

  if (boot === "checking") {
    return (
      <div className="app-bg flex h-full items-center justify-center">
        <div className="glass-strong flex flex-col items-center gap-4 rounded-2xl px-10 py-8">
          <div className="relative">
            <div className="h-14 w-14 rounded-full border-2 border-sky-400/20" />
            <div className="absolute inset-0 h-14 w-14 animate-spin rounded-full border-2 border-transparent border-t-sky-400" />
          </div>
          <p className="font-display text-sm font-semibold text-white">
            Warming up AML engine…
          </p>
          <p className="text-xs text-slate-400">
            Loading model, scoring transactions, building network graph
          </p>
        </div>
      </div>
    );
  }

  if (boot === "error") {
    return (
      <div className="app-bg flex h-full items-center justify-center p-6">
        <div className="glass-strong max-w-md rounded-2xl p-8 text-center">
          <p className="font-display text-lg font-bold text-red-400">
            Backend not reachable
          </p>
          <p className="mt-2 text-sm text-slate-400">{bootError}</p>
          <p className="mt-4 text-xs text-slate-500">
            Start the backend: <code className="rounded bg-white/10 px-1.5 py-0.5">python -m uvicorn main:app --port 8000</code>
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-gradient-to-r from-sky-500 to-violet-500 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-bg flex h-full text-slate-200">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onMenu={() => setSidebarOpen(true)}
          onUpload={() => setUploadOpen(true)}
          onSearch={setSearch}
        />
        <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <Routes location={location}>
                <Route path="/" element={<Overview />} />
                <Route path="/transactions" element={<Transactions search={search} />} />
                <Route path="/explain" element={<Explain />} />
                <Route path="/detection" element={<Detection />} />
                <Route path="/network" element={<Network />} />
                <Route path="/insights" element={<Insights />} />
                <Route path="/report" element={<Report />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <UploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(res) => {
          setSource(res.source);
          refresh();
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
