const BASE = "/api";

async function get(path) {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status}: ${text}`);
  }
  return res.json();
}

export const api = {
  health: () => get("/health"),
  overview: (threshold) => get(`/overview?threshold=${threshold}`),
  transactions: (params) => {
    const q = new URLSearchParams(params).toString();
    return get(`/transactions?${q}`);
  },
  comparison: (mlThreshold = 0.5) => get(`/comparison?ml_threshold=${mlThreshold}`),
  transaction: (index) => get(`/transactions/${index}`),
  explain: (index) => get(`/explain/${index}`),
  network: (threshold, limit = 220) =>
    get(`/network?threshold=${threshold}&limit=${limit}`),
  insights: (threshold) => get(`/insights?threshold=${threshold}`),
  reportUrl: (index, notes = "") =>
    `${BASE}/report/${index}?notes=${encodeURIComponent(notes)}`,
  upload: async (file) => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${BASE}/upload`, { method: "POST", body: form });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `Upload failed (${res.status})`);
    }
    return res.json();
  },
};
