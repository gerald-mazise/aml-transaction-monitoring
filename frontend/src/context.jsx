import { createContext, useContext, useState } from "react";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [threshold, setThreshold] = useState(60);
  const [refreshKey, setRefreshKey] = useState(0);
  const [source, setSource] = useState("");

  const refresh = () => setRefreshKey((k) => k + 1);

  return (
    <AppContext.Provider
      value={{ threshold, setThreshold, refreshKey, refresh, source, setSource }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
