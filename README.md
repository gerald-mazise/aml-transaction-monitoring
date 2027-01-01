<p align="center">
  <img src="docs/banner.jpg" alt="AML ProtoType — AI transaction monitoring with rules and machine learning" width="100%">
</p>

<h1 align="center">AML ProtoType — AI Transaction Monitoring</h1>

<p align="center">
  An anti-money-laundering prototype that pairs a <strong>rule engine</strong> with a
  <strong>machine-learning ensemble</strong> and <strong>SHAP explainability</strong>,
  wrapped in a glassmorphism dashboard with dark and light themes.
</p>

<p align="center">
  <a href="https://github.com/gerald-mazise/aml-transaction-monitoring/actions/workflows/ci.yml"><img src="https://github.com/gerald-mazise/aml-transaction-monitoring/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/License-MIT-22c55e.svg" alt="License: MIT">
  <img src="https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white" alt="Python">
  <img src="https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=0b1220" alt="React">
</p>

---

## Screenshots

Every image below is the **live app** running on the full 275,481-row dataset,
captured at 1440×900. No mock-ups.

| | |
|:---:|:---:|
| <img src="docs/screenshots/overview-dark.png" alt="Executive Overview dashboard in dark theme" width="100%"> | <img src="docs/screenshots/overview-light.png" alt="Executive Overview dashboard in light theme" width="100%"> |
| **Executive Overview · dark** — KPIs, risk over time, severity mix, ensemble health | **Executive Overview · light** — the same view in light mode |
| <img src="docs/screenshots/transactions.png" alt="Transaction Monitor table with risk, severity and signal badges" width="100%"> | <img src="docs/screenshots/explainability.png" alt="Explainability page with SHAP feature contributions" width="100%"> |
| **Transactions** — filterable, paginated alert monitor with severity and ML signals | **Explainability** — per-transaction SHAP drivers (red up, blue down) |
| <img src="docs/screenshots/model-vs-rules.png" alt="Model vs Rules overlap matrix and flag composition" width="100%"> | <img src="docs/screenshots/network.png" alt="Account Network graph coloured by risk" width="100%"> |
| **Model vs Rules** — overlap matrix, flag composition, rule-score vs ML-probability space | **Network** — account graph coloured by risk to spot mule rings and layering |
| <img src="docs/screenshots/business-insights.png" alt="Business Insights page with recommendations and risk by payment format" width="100%"> | <img src="docs/screenshots/investigation.png" alt="Investigation Report page with SAR-style preview and PDF export" width="100%"> |
| **Business Insights** — structuring rate, Pareto concentration, cost and recommendations | **Investigation** — SAR-style report draft with editable notes and PDF export |

---

## Why this exists

Transaction-monitoring teams sit between two bad options: rules alone miss novel
laundering behaviour, while models alone are hard to defend to auditors. This
project runs **both** side by side, scores every transaction, shows **where the
two engines disagree**, and explains each decision with SHAP values — all in a
single local app you can run by double-clicking a file.

Built as an MBA FinTech prototype for demonstrating how AML analytics,
explainable AI and compliance operations fit together.

---

## Highlights

- **Rules + ML ensemble** — 7 typology rules combined with a soft-voting
  XGBoost / Random Forest / Logistic Regression ensemble.
- **Explainable by default** — per-transaction SHAP contributions (red drives
  risk up, blue drives it down).
- **Model vs Rules** — a dedicated page showing the 2×2 overlap matrix, flag
  composition, a rule-score vs ML-probability scatter, and per-rule volumes.
- **Live CSV upload** — drop in a new CSV in the top bar and the model retrains
  and replaces the active dataset on the spot.
- **Graph analytics** — NetworkX account graph to spot mule rings and layering.
- **MBA business insights** — structuring rate, Pareto account concentration,
  investigation cost estimate and executive recommendations.
- **PDF investigation reports** — SAR-style draft with SHAP drivers, notes and
  recommended next steps.
- **Premium UI** — React 18 + Tailwind + Framer Motion + Recharts, glassmorphism,
  dark/light mode, responsive layout.

---

## Architecture

<p align="center">
  <img src="docs/architecture.svg" alt="AML ProtoType architecture: CSV data flows through feature engineering into an ML ensemble and rule engine, feeding a risk score exposed by FastAPI and the React dashboard as SHAP explanations, a NetworkX graph, business insights and PDF reports." width="100%">
</p>

| Layer | Stack |
|-------|-------|
| Frontend | React 18, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide |
| Backend | FastAPI, Uvicorn |
| ML | XGBoost, scikit-learn (Random Forest, Logistic Regression, preprocessing) |
| Explainability | SHAP `TreeExplainer` |
| Graph | NetworkX |
| Reporting | fpdf2 |
| Storage | Joblib artifact cache (`backend/artifacts/`) |

---

## Dashboard modules

| # | Module | Route | What it shows |
|---|--------|-------|---------------|
| 1 | **Overview** | `/` | KPIs, alert severity mix, risk over time, ensemble health, top-risk accounts |
| 2 | **Transactions** | `/transactions` | Filterable, paginated alert monitor with detail drawer; filter by severity and detection source |
| 3 | **Explainability** | `/explain` | SHAP contributions for a selected transaction |
| 4 | **Model vs Rules** | `/detection` | ML-vs-rule overlap matrix, flag composition, scatter, rule trigger volume |
| 5 | **Network** | `/network` | Interactive account graph, colour-coded by risk |
| 6 | **Business Insights** | `/insights` | Structuring rate, Pareto concentration, cost, recommendations |
| 7 | **Investigation** | `/report` | SAR-style report preview, editable notes, downloadable PDF |

A global **risk threshold** slider in the top bar (default `60`) re-scopes every
page. Clicking **Upload CSV** retrains the pipeline on new data.

---

## Model vs Rules

Two independent detectors are compared across the full dataset:

- **ML flag** — ensemble probability `≥ 0.5`
- **Rule flag** — at least one typology rule triggered (`rule_score > 0`)

| Category | Transactions | Share |
|---|---:|---:|
| Caught by both | 231,751 | 84.1% |
| **ML only** (unique ML value) | 1,034 | 0.4% |
| **Rules only** (unique rule value) | 42,305 | 15.4% |
| Neither | 391 | 0.1% |
| **Total** | **275,481** | **100%** |

Engine agreement is **84.3%**. The takeaway is deliberately blunt: rules catch
volume, the model finds patterns rules miss, and running both is better than
either alone.

On the **Transactions** page, the *Source* filter (Any / Both / ML only /
Rules only) slices the table because `ML only` cases can never exceed the risk
threshold by construction — selecting a source evaluates across all risk levels.

---

## Quick start

### Prerequisites

- **Python 3.10+**
- **Node.js 20.19+** (or 22.12+) — only needed to build the frontend the first time

### One-click launch

**Windows** — double-click `start.bat`.

**macOS / Linux**

```bash
chmod +x start.sh
./start.sh
```

The launcher builds the React frontend if it is missing, starts FastAPI, and
opens **http://127.0.0.1:8000**. The first run also trains the model (the full
dataset takes roughly 30–60 seconds; cached restarts are near-instant).

### Manual run

```bash
# 1. Python dependencies
pip install -r requirements.txt

# 2. Build the frontend
cd frontend
npm install
npm run build

# 3. Start the server (API + built UI on one port)
cd ../backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

### Frontend dev mode (optional)

```bash
cd frontend
npm run dev      # http://localhost:5173 — /api is proxied to :8000
```

---

## Dataset

- **Bundled sample:** `data/sample_transactions.csv` — 5,000 rows, stratified
  (2,500 laundering / 2,500 clean), so a fresh clone runs immediately.
- **Full dataset:** 275,481 rows. Place `HI_Large_workable.csv` in `data/`,
  the repo root, or the parent folder to have it picked up automatically.
  It is intentionally not committed (see `.gitignore`).

Expected columns:

```
Timestamp, From Bank, Account, To Bank, Account_1, Amount Received,
Receiving Currency, Amount Paid, Payment Currency, Payment Format, Is Laundering
```

### CSV upload

Click **Upload CSV** in the top bar. The backend validates the file, retrains,
and swaps the active dataset without a restart.

---

## How detection works

### Rule engine (weighted, clipped to 0–100)

| Rule | Trigger | Weight |
|---|---|---:|
| Structuring | `9,000 ≤ amount < 10,000` | 25 |
| High velocity | account activity ≥ 5 tx/day | 20 |
| Unusual amount | amount z-score > 2.5 | 18 |
| Cross-currency | receiving ≠ payment currency | 15 |
| Cross-bank | from bank ≠ to bank | 12 |
| Off-hours | before 08:00 or from 20:00 | 10 |
| Weekend | Saturday / Sunday | 8 |

### ML ensemble

Soft-voting probabilities: **XGBoost 0.5 + Random Forest 0.3 + Logistic
Regression 0.2**. Features are derived only — raw account and bank IDs are
never model inputs.

`amount`, `amt_log`, `amt_zscore`, `hour`, `dow`, `is_weekend`, `is_offhours`,
`structuring_flag`, `cross_bank`, `cross_currency`, `pf_code`, `cur_code`,
`account_tx_24h`, `account_amt_24h`.

### Combined risk score

```
risk_score = (0.6 × ml_prob + 0.4 × rule_score / 100) × 100
severity   = Critical ≥ 80 · High ≥ 60 · Medium ≥ 40 · Low < 40
```

### Held-out performance (time-based 80/20 split)

| Metric | Ensemble | XGBoost | Random Forest | Logistic |
|---|---:|---:|---:|---:|
| ROC-AUC | **0.9752** | 0.9791 | 0.9730 | 0.9515 |
| PR-AUC | **0.9961** | 0.9970 | 0.9958 | 0.9905 |

Precision **0.9799** · Recall **0.9938** on 55,097 held-out rows.

### Overfitting safeguards

| Safeguard | Implementation |
|---|---|
| Time-based split | Train on the first 80% of timestamps, test on the last 20% |
| No raw IDs | Account and bank IDs are never model features |
| Derived features only | Velocity, z-scores, structuring band, cross-bank/currency |
| Class weighting | `scale_pos_weight` for XGBoost; balanced RF/LR |
| Regularization | Depth limits, subsampling, column sampling, L1/L2, early stopping |
| Imbalance-aware metrics | PR-AUC, precision, recall — not plain accuracy |

> **Note on the dataset:** the source data is heavily imbalanced (~82% labelled
> laundering), which is why the default threshold flags a large share of rows.
> The threshold slider is there to let the operator trade off precision and
> recall for their own investigation capacity.

---

## API reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Pipeline readiness |
| `GET` | `/api/overview?threshold=60` | KPIs, metrics, severity mix |
| `GET` | `/api/transactions?threshold=60&page=1&size=25&severity=All&search=&detection_source=Any` | Filtered, paginated alerts |
| `GET` | `/api/transactions/{index}` | Single transaction |
| `GET` | `/api/explain/{index}` | SHAP values |
| `GET` | `/api/comparison?ml_threshold=0.5` | ML-vs-rules comparison and scatter sample |
| `GET` | `/api/network?threshold=60&limit=250` | Account graph |
| `GET` | `/api/insights?threshold=60` | MBA business insights |
| `GET` | `/api/report/{index}?notes=...` | Downloadable PDF report |
| `POST` | `/api/upload` | Upload a CSV, retrain, replace active data |

Interactive docs: **http://127.0.0.1:8000/docs**

---

## Project structure

```
aml-prototype/
├── backend/
│   ├── main.py                 # FastAPI routes + SPA host
│   ├── pipeline.py             # features, ensemble, rules, SHAP, graph, insights, PDF
│   ├── artifacts/              # cached trained state (generated, gitignored)
│   └── tests/
│       └── test_pipeline.py    # unit tests (features, rules, comparison)
├── frontend/
│   ├── src/
│   │   ├── pages/              # Overview, Transactions, Explain, Detection, Network, Insights, Report
│   │   ├── components/         # GlassCard, KpiCard, RiskBadge, Sidebar, Topbar, UploadDialog
│   │   ├── api.js, context.jsx, theme.jsx, utils.js
│   │   └── index.css
│   ├── index.html
│   └── package.json
├── data/
│   └── sample_transactions.csv # 5,000-row demo dataset
├── docs/
│   ├── banner.jpg              # project banner
│   ├── architecture.svg        # architecture diagram
│   └── screenshots/            # dashboard screenshots (this README)
├── .github/workflows/ci.yml    # backend tests + frontend build
├── start.bat                   # Windows one-click launcher
├── start.sh                    # macOS / Linux launcher
├── requirements.txt
├── LICENSE
└── README.md
```

---

## Testing

```bash
python -m unittest discover -s backend/tests -v    # 7 tests, no training required
```

CI runs the same suite plus a production build of the frontend on every push.

---

## Limitations & disclaimer

- This is an **educational prototype**, not production AML software.
- The bundled data is synthetic / anonymised; results do not transfer to real
  institutions without re-validation and governance.
- SHAP explanations describe the XGBoost component; the ensemble also includes
  Random Forest and Logistic Regression.
- Velocity is approximated by same-day account activity for speed on the full
  275k-row dataset.

---

## Author

**Gerald Mazise**
GitHub: [@gerald-mazise](https://github.com/gerald-mazise)

## License

[MIT](LICENSE) © 2027 Gerald Mazise
