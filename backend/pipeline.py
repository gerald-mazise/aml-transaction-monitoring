"""
AML ProtoType — Backend pipeline
Data loading, feature engineering, ensemble training, risk scoring,
SHAP explainability, network graph, business insights, PDF reports.

Designed to be fast: batch vectorized scoring, disk-cached artifacts.
"""

import os
import json
import warnings
from datetime import datetime

import numpy as np
import pandas as pd
import joblib

warnings.filterwarnings("ignore")

from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, average_precision_score, confusion_matrix
import xgboost as xgb

try:
    import shap
    SHAP_OK = True
except Exception:
    SHAP_OK = False

try:
    import networkx as nx
    NX_OK = True
except Exception:
    NX_OK = False

try:
    from fpdf import FPDF
    PDF_OK = True
except Exception:
    PDF_OK = False


# ----------------------------------------------------------------------
# Paths
# ----------------------------------------------------------------------
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(BACKEND_DIR)
ARTIFACT_DIR = os.path.join(BACKEND_DIR, "artifacts")
os.makedirs(ARTIFACT_DIR, exist_ok=True)

# Full dataset locations are checked first; the bundled sample is the
# out-of-the-box fallback for a fresh clone.
CANDIDATE_CSVS = [
    os.path.join(PROJECT_DIR, "data", "HI_Large_workable.csv"),
    os.path.join(PROJECT_DIR, "HI_Large_workable.csv"),
    os.path.join(os.path.dirname(PROJECT_DIR), "HI_Large_workable.csv"),
    os.path.join(PROJECT_DIR, "data", "sample_transactions.csv"),
]

DEFAULT_CSV = next((p for p in CANDIDATE_CSVS if os.path.exists(p)), CANDIDATE_CSVS[0])

# Feature columns used by the model (all derived; no raw account IDs)
FEATURE_COLS = [
    "amount", "amt_log", "amt_zscore", "hour", "dow", "is_weekend",
    "is_offhours", "structuring_flag", "cross_bank", "cross_currency",
    "pf_code", "cur_code", "account_tx_24h", "account_amt_24h",
]


# ----------------------------------------------------------------------
# Helpers
# ----------------------------------------------------------------------
def _file_signature(path):
    try:
        st = os.stat(path)
        return f"{path}:{st.st_size}:{int(st.st_mtime)}"
    except Exception:
        return "missing"


def _save_artifacts(obj, name):
    joblib.dump(obj, os.path.join(ARTIFACT_DIR, name))


def _load_artifacts(name):
    p = os.path.join(ARTIFACT_DIR, name)
    if os.path.exists(p):
        try:
            return joblib.load(p)
        except Exception:
            return None
    return None


# ----------------------------------------------------------------------
# Data loading + feature engineering
# ----------------------------------------------------------------------
def clean_and_sort(df):
    df = df.copy()
    df.columns = [str(c).strip() for c in df.columns]

    if "Timestamp" in df.columns:
        df["Timestamp"] = pd.to_datetime(df["Timestamp"], errors="coerce")
        if df["Timestamp"].isna().any():
            df = df.dropna(subset=["Timestamp"])
        df = df.sort_values("Timestamp").reset_index(drop=True)
    else:
        df["Timestamp"] = pd.date_range("2022-01-01", periods=len(df), freq="h")

    # Resolve amount column
    if "Amount Received" in df.columns:
        df["amount"] = pd.to_numeric(df["Amount Received"], errors="coerce")
    elif "Amount Paid" in df.columns:
        df["amount"] = pd.to_numeric(df["Amount Paid"], errors="coerce")
    else:
        num = df.select_dtypes(include=[np.number]).columns
        df["amount"] = pd.to_numeric(df[num[0]], errors="coerce") if len(num) else 0.0

    df["amount"] = df["amount"].fillna(0.0)
    return df


def engineer_features(df):
    df = df.copy()

    df["hour"] = df["Timestamp"].dt.hour.fillna(0).astype(int)
    df["dow"] = df["Timestamp"].dt.dayofweek.fillna(0).astype(int)
    df["is_weekend"] = (df["dow"] >= 5).astype(int)
    df["is_offhours"] = ((df["hour"] < 8) | (df["hour"] >= 20)).astype(int)

    df["amt_log"] = np.log1p(df["amount"].clip(lower=0))
    amt_std = df["amount"].std()
    df["amt_zscore"] = (df["amount"] - df["amount"].mean()) / (amt_std + 1e-9)

    # Structuring: classic just-under-10k band
    df["structuring_flag"] = ((df["amount"] >= 9000) & (df["amount"] < 10000)).astype(int)

    # Cross-bank / cross-currency
    if "From Bank" in df.columns and "To Bank" in df.columns:
        df["cross_bank"] = (df["From Bank"].astype(str) != df["To Bank"].astype(str)).astype(int)
    else:
        df["cross_bank"] = 0

    if "Receiving Currency" in df.columns and "Payment Currency" in df.columns:
        df["cross_currency"] = (
            df["Receiving Currency"].astype(str) != df["Payment Currency"].astype(str)
        ).astype(int)
    else:
        df["cross_currency"] = 0

    # Payment format / currency encoding
    if "Payment Format" in df.columns:
        le = LabelEncoder()
        df["pf_code"] = le.fit_transform(df["Payment Format"].astype(str))
    else:
        df["pf_code"] = 0

    if "Receiving Currency" in df.columns:
        le = LabelEncoder()
        df["cur_code"] = le.fit_transform(df["Receiving Currency"].astype(str))
    else:
        df["cur_code"] = 0

    # Account velocity. We use same-day activity per account as a fast,
    # interpretable proxy for transfer velocity (avoids slow per-group
    # time-window rolling on 275k rows).
    acct_col = "Account" if "Account" in df.columns else None
    if acct_col is not None:
        df = df.sort_values("Timestamp")
        df["_day"] = df["Timestamp"].dt.date
        df["account_tx_24h"] = df.groupby([acct_col, "_day"])["amount"].transform("count").fillna(0)
        df["account_amt_24h"] = df.groupby([acct_col, "_day"])["amount"].transform("sum").fillna(0)
        df = df.drop(columns=["_day"])
    else:
        df["account_tx_24h"] = 0
        df["account_amt_24h"] = 0

    return df


# ----------------------------------------------------------------------
# Ensemble training
# ----------------------------------------------------------------------
def train_ensemble(df, target_col="Is Laundering"):
    X = df[FEATURE_COLS].fillna(0).astype(float)
    y = df[target_col].astype(int)

    split_idx = int(len(X) * 0.8)
    X_train, X_test = X.iloc[:split_idx], X.iloc[split_idx:]
    y_train, y_test = y.iloc[:split_idx], y.iloc[split_idx:]

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    neg, pos = np.bincount(y_train, minlength=2)
    spw = max(neg / max(pos, 1), 1.0)

    xgb_model = xgb.XGBClassifier(
        n_estimators=220, max_depth=5, learning_rate=0.05,
        subsample=0.85, colsample_bytree=0.85, scale_pos_weight=spw,
        reg_lambda=1.0, reg_alpha=0.1, early_stopping_rounds=30,
        eval_metric="aucpr", n_jobs=-1, random_state=42, verbosity=0,
    )
    xgb_model.fit(X_train_s, y_train, eval_set=[(X_test_s, y_test)], verbose=False)

    rf_model = RandomForestClassifier(
        n_estimators=160, max_depth=8, min_samples_leaf=10,
        class_weight="balanced", n_jobs=-1, random_state=42,
    )
    rf_model.fit(X_train_s, y_train)

    lr_model = LogisticRegression(
        max_iter=1000, class_weight="balanced", C=0.5, n_jobs=-1,
    )
    lr_model.fit(X_train_s, y_train)

    # Ensemble probabilities (weighted soft vote)
    xgb_prob = xgb_model.predict_proba(X_test_s)[:, 1]
    rf_prob = rf_model.predict_proba(X_test_s)[:, 1]
    lr_prob = lr_model.predict_proba(X_test_s)[:, 1]
    ens_prob = 0.5 * xgb_prob + 0.3 * rf_prob + 0.2 * lr_prob

    auc = float(roc_auc_score(y_test, ens_prob))
    ap = float(average_precision_score(y_test, ens_prob))
    preds = (ens_prob >= 0.5).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_test, preds, labels=[0, 1]).ravel()
    precision = float(tp / max(tp + fp, 1))
    recall = float(tp / max(tp + fn, 1))

    metrics = {
        "roc_auc": round(auc, 4),
        "pr_auc": round(ap, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "tp": int(tp), "fp": int(fp), "tn": int(tn), "fn": int(fn),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "model_weights": {"xgboost": 0.5, "random_forest": 0.3, "logistic": 0.2},
    }

    # Per-model metrics for the dashboard
    per_model = {}
    for name, prob in [("XGBoost", xgb_prob), ("Random Forest", rf_prob), ("Logistic Regression", lr_prob)]:
        per_model[name] = {
            "roc_auc": round(float(roc_auc_score(y_test, prob)), 4),
            "pr_auc": round(float(average_precision_score(y_test, prob)), 4),
        }
    metrics["per_model"] = per_model

    models = {"xgb": xgb_model, "rf": rf_model, "lr": lr_model, "scaler": scaler}
    return models, metrics


def predict_proba(models, X):
    Xs = models["scaler"].transform(X)
    p = (
        0.5 * models["xgb"].predict_proba(Xs)[:, 1]
        + 0.3 * models["rf"].predict_proba(Xs)[:, 1]
        + 0.2 * models["lr"].predict_proba(Xs)[:, 1]
    )
    return np.clip(p, 0, 1)


# ----------------------------------------------------------------------
# Rule engine (vectorized) + risk scoring
# ----------------------------------------------------------------------
def apply_rules(df):
    out = df.copy()

    out["rule_structuring"] = out["structuring_flag"].astype(int)
    out["rule_offhours"] = out["is_offhours"].astype(int)
    out["rule_weekend"] = out["is_weekend"].astype(int)
    out["rule_cross_bank"] = out["cross_bank"].astype(int)
    out["rule_cross_currency"] = out["cross_currency"].astype(int)
    out["rule_velocity"] = (out["account_tx_24h"] >= 5).astype(int)
    out["rule_unusual_amount"] = (out["amt_zscore"] > 2.5).astype(int)

    out["rule_score"] = (
        25 * out["rule_structuring"]
        + 10 * out["rule_offhours"]
        + 8 * out["rule_weekend"]
        + 12 * out["rule_cross_bank"]
        + 15 * out["rule_cross_currency"]
        + 20 * out["rule_velocity"]
        + 18 * out["rule_unusual_amount"]
    ).clip(0, 100)

    return out


RULE_LABELS = {
    "rule_structuring": "Structuring (<$10k)",
    "rule_offhours": "Off-hours",
    "rule_weekend": "Weekend",
    "rule_cross_bank": "Cross-bank",
    "rule_cross_currency": "Cross-currency",
    "rule_velocity": "High velocity",
    "rule_unusual_amount": "Unusual amount",
}


def severity_from_score(score):
    if score >= 80:
        return "Critical"
    if score >= 60:
        return "High"
    if score >= 40:
        return "Medium"
    return "Low"


def score_all(df, models):
    out = apply_rules(df)
    ml_prob = predict_proba(models, out[FEATURE_COLS].fillna(0).astype(float))
    out["ml_prob"] = ml_prob
    rule_norm = out["rule_score"] / 100.0
    out["risk_score"] = np.clip(0.6 * ml_prob + 0.4 * rule_norm, 0, 1) * 100
    out["severity"] = out["risk_score"].apply(severity_from_score)
    return out


def triggered_for_row(row):
    return [label for col, label in RULE_LABELS.items() if int(row.get(col, 0)) == 1]


# ----------------------------------------------------------------------
# Full build (cached to disk)
# ----------------------------------------------------------------------
def build_from_csv(csv_path=None, force=False):
    csv_path = csv_path or DEFAULT_CSV
    sig = _file_signature(csv_path)

    if not force:
        cached = _load_artifacts("pipeline_state.joblib")
        if cached and cached.get("signature") == sig:
            return cached

    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"CSV not found: {csv_path}")

    print(f"[AML] Building pipeline from {csv_path} ...")
    raw = pd.read_csv(csv_path)
    df = clean_and_sort(raw)
    df = engineer_features(df)

    if "Is Laundering" not in df.columns:
        raise ValueError("Dataset must contain 'Is Laundering' target column for training.")

    models, metrics = train_ensemble(df)
    scored = score_all(df, models)

    state = {
        "signature": sig,
        "source": os.path.basename(csv_path),
        "built_at": datetime.now().isoformat(timespec="seconds"),
        "metrics": metrics,
        "models": models,
        "df": scored,
    }
    _save_artifacts(state, "pipeline_state.joblib")
    print("[AML] Pipeline ready.")
    return state


# ----------------------------------------------------------------------
# Serialization for API
# ----------------------------------------------------------------------
def _json_safe(v):
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.floating,)):
        return float(v)
    if isinstance(v, (np.bool_,)):
        return bool(v)
    if isinstance(v, pd.Timestamp):
        return v.strftime("%Y-%m-%d %H:%M")
    return v


def row_to_dict(row, include_triggered=True):
    d = {
        "index": int(row.name),
        "timestamp": _json_safe(row.get("Timestamp")),
        "from_bank": _json_safe(row.get("From Bank", "")),
        "account": str(row.get("Account", "")),
        "to_bank": _json_safe(row.get("To Bank", "")),
        "account_1": str(row.get("Account_1", "")),
        "amount": float(row.get("amount", 0)),
        "currency": str(row.get("Receiving Currency", "")),
        "payment_format": str(row.get("Payment Format", "")),
        "ml_prob": round(float(row.get("ml_prob", 0)), 4),
        "rule_score": round(float(row.get("rule_score", 0)), 1),
        "risk_score": round(float(row.get("risk_score", 0)), 1),
        "severity": str(row.get("severity", "Low")),
        "detection_source": detection_source_for_row(row),
    }
    if include_triggered:
        d["triggered"] = triggered_for_row(row)
    return d


def detection_source_for_row(row, ml_threshold=0.5):
    ml_f = float(row.get("ml_prob", 0)) >= ml_threshold
    rule_f = float(row.get("rule_score", 0)) > 0
    if ml_f and rule_f:
        return "Both"
    if ml_f:
        return "ML only"
    if rule_f:
        return "Rules only"
    return "Neither"


def get_overview(state, threshold=60):
    df = state["df"]
    alerts = df[df["risk_score"] >= threshold]
    sev_counts = alerts["severity"].value_counts().to_dict()
    return {
        "source": state["source"],
        "built_at": state["built_at"],
        "metrics": state["metrics"],
        "total_transactions": int(len(df)),
        "flagged": int(len(alerts)),
        "risk_exposure": round(float(alerts["amount"].sum()), 2),
        "total_volume": round(float(df["amount"].sum()), 2),
        "severity_mix": {k: int(v) for k, v in sev_counts.items()},
        "threshold": threshold,
    }


def get_transactions(state, threshold=60, page=1, size=25, search="", severity=None, detection_source="Any"):
    df = state["df"]
    # When the user slices by detection source we evaluate across ALL risk
    # levels, because "ML only" and "Rules only" are independent of the score.
    if detection_source and detection_source != "Any":
        a = df.copy()
    else:
        a = df[df["risk_score"] >= threshold]
    if severity and severity != "All":
        a = a[a["severity"] == severity]
    if detection_source and detection_source != "Any":
        ml_f = a["ml_prob"] >= 0.5
        rl_f = a["rule_score"] > 0
        if detection_source == "Both":
            a = a[ml_f & rl_f]
        elif detection_source == "ML only":
            a = a[ml_f & ~rl_f]
        elif detection_source == "Rules only":
            a = a[~ml_f & rl_f]
    if search:
        s = search.lower()
        mask = (
            a["Account"].astype(str).str.lower().str.contains(s, na=False)
            | a["Account_1"].astype(str).str.lower().str.contains(s, na=False)
            | a["Payment Format"].astype(str).str.lower().str.contains(s, na=False)
        )
        a = a[mask]
    a = a.sort_values("risk_score", ascending=False)
    total = int(len(a))
    start = max((page - 1) * size, 0)
    page_df = a.iloc[start:start + size]
    rows = [row_to_dict(r) for _, r in page_df.iterrows()]
    return {"total": total, "page": page, "size": size, "rows": rows}


def get_transaction(state, index):
    df = state["df"]
    if index not in df.index:
        raise KeyError("not found")
    return row_to_dict(df.loc[index])


def get_explanation(state, index):
    df = state["df"]
    if index not in df.index:
        raise KeyError("not found")
    row = df.loc[index]
    models = state["models"]

    if not SHAP_OK:
        return {"available": False, "reason": "shap not installed", "contributions": []}

    try:
        explainer = shap.TreeExplainer(models["xgb"])
        x = row[FEATURE_COLS].to_numpy(dtype=float).reshape(1, -1)
        xs = models["scaler"].transform(x)
        sv = explainer.shap_values(xs)
        if isinstance(sv, list):
            sv = sv[1]
        sv = np.asarray(sv).reshape(-1)
        pairs = sorted(
            zip(FEATURE_COLS, sv.tolist()),
            key=lambda p: abs(p[1]),
            reverse=True,
        )[:10]
        return {
            "available": True,
            "base_value": float(np.asarray(explainer.expected_value).reshape(-1)[-1]) if np.size(explainer.expected_value) else 0.0,
            "contributions": [{"feature": f, "value": round(float(v), 5)} for f, v in pairs],
        }
    except Exception as e:
        return {"available": False, "reason": str(e), "contributions": []}


def get_network(state, threshold=60, limit=250):
    if not NX_OK:
        return {"nodes": [], "edges": []}
    df = state["df"]
    a = df[df["risk_score"] >= threshold].sort_values("risk_score", ascending=False).head(limit)
    if len(a) == 0:
        return {"nodes": [], "edges": []}

    acct_src = "Account" if "Account" in a.columns else a.columns[0]
    acct_dst = "Account_1" if "Account_1" in a.columns else acct_src

    G = nx.Graph()
    for _, r in a.iterrows():
        u, v = str(r[acct_src]), str(r[acct_dst])
        risk = float(r["risk_score"])
        if G.has_edge(u, v):
            G[u][v]["weight"] += 1
            G[u][v]["risk"] = max(G[u][v]["risk"], risk)
        else:
            G.add_edge(u, v, weight=1, risk=risk)

    pos = nx.spring_layout(G, seed=42, k=0.6, iterations=50)

    # normalize positions to 0..1
    xs = [p[0] for p in pos.values()]
    ys = [p[1] for p in pos.values()]
    minx, maxx = min(xs), max(xs)
    miny, maxy = min(ys), max(ys)
    spanx = (maxx - minx) or 1
    spany = (maxy - miny) or 1

    node_risk = {}
    node_deg = {}
    for n in G.nodes():
        inc = [d["risk"] for _, _, d in G.edges(n, data=True)]
        node_risk[n] = max(inc) if inc else 0
        node_deg[n] = G.degree(n)

    nodes = []
    for n in G.nodes():
        px, py = pos[n]
        nodes.append({
            "id": n,
            "x": round((px - minx) / spanx, 4),
            "y": round((py - miny) / spany, 4),
            "risk": round(float(node_risk[n]), 1),
            "degree": int(node_deg[n]),
        })

    edges = [
        {"source": u, "target": v, "weight": int(d["weight"]), "risk": round(float(d["risk"]), 1)}
        for u, v, d in G.edges(data=True)
    ]

    return {"nodes": nodes, "edges": edges, "node_count": len(nodes), "edge_count": len(edges)}


def get_insights(state, threshold=60):
    df = state["df"]
    a = df[df["risk_score"] >= threshold]
    if len(a) == 0:
        return {"empty": True}

    total_vol = float(df["amount"].sum())
    flagged_vol = float(a["amount"].sum())

    fmt = (
        a.groupby("Payment Format")["risk_score"].mean().sort_values(ascending=False)
        .round(1).reset_index().rename(columns={"Payment Format": "format", "risk_score": "avg_risk"})
    )
    cur = (
        a.groupby("Receiving Currency")["risk_score"].mean().sort_values(ascending=False)
        .head(10).round(1).reset_index().rename(columns={"Receiving Currency": "currency", "risk_score": "avg_risk"})
    )

    top_accounts = (
        a.groupby("Account")["risk_score"].max().nlargest(10).round(1).reset_index()
        .rename(columns={"Account": "account", "risk_score": "max_risk"})
    )

    struct_rate = float(a["structuring_flag"].mean())

    # Pareto: share of flagged volume from top 10% accounts
    acct_vol = a.groupby("Account")["amount"].sum().sort_values(ascending=False)
    n_top = max(int(len(acct_vol) * 0.1), 1)
    top_share = float(acct_vol.head(n_top).sum() / max(acct_vol.sum(), 1))

    est_cost = float(len(a) * 150)

    # Risk over time (hourly)
    timeline = (
        a.set_index("Timestamp").resample("D")["risk_score"].mean().dropna()
        .reset_index().rename(columns={"Timestamp": "date", "risk_score": "avg_risk"})
    )
    timeline["date"] = timeline["date"].dt.strftime("%Y-%m-%d")

    return {
        "empty": False,
        "flagged_volume_share": round(flagged_vol / max(total_vol, 1), 4),
        "flagged_volume": round(flagged_vol, 2),
        "total_volume": round(total_vol, 2),
        "structuring_rate": round(struct_rate, 4),
        "top10_pareto_share": round(top_share, 4),
        "est_investigation_cost": round(est_cost, 2),
        "flagged_count": int(len(a)),
        "by_format": fmt.to_dict(orient="records"),
        "by_currency": cur.to_dict(orient="records"),
        "top_accounts": top_accounts.to_dict(orient="records"),
        "timeline": timeline.to_dict(orient="records"),
    }


def get_comparison(state, ml_threshold=0.5):
    """Compare ML-flagged vs rule-flagged transactions across the full dataset."""
    df = state["df"]
    ml_f = df["ml_prob"] >= ml_threshold
    rule_f = df["rule_score"] > 0

    both = int((ml_f & rule_f).sum())
    ml_only = int((ml_f & ~rule_f).sum())
    rules_only = int((~ml_f & rule_f).sum())
    neither = int((~ml_f & ~rule_f).sum())
    total = int(len(df))
    union = both + ml_only + rules_only
    agreement = (both + neither) / total if total else 0.0

    # Per-rule trigger counts
    rule_counts = [
        {"rule": RULE_LABELS[c], "count": int((df[c] == 1).sum())}
        for c in RULE_LABELS
    ]
    rule_counts.sort(key=lambda x: x["count"], reverse=True)

    # Scatter sample (bounded) for the visual
    n = min(1600, total)
    sample = df.sample(n=n, random_state=42) if total > n else df
    ml_s = sample["ml_prob"] >= ml_threshold
    rl_s = sample["rule_score"] > 0
    points = []
    for (_, r), m, rl in zip(sample.iterrows(), ml_s, rl_s):
        if m and rl:
            cat = "Both"
        elif m:
            cat = "ML only"
        elif rl:
            cat = "Rules only"
        else:
            cat = "Neither"
        points.append({
            "x": round(float(r["rule_score"]), 1),
            "y": round(float(r["ml_prob"]), 4),
            "cat": cat,
        })

    return {
        "ml_threshold": ml_threshold,
        "total": total,
        "ml_flagged": int(ml_f.sum()),
        "rule_flagged": int(rule_f.sum()),
        "both": both,
        "ml_only": ml_only,
        "rules_only": rules_only,
        "neither": neither,
        "union": union,
        "agreement": round(agreement, 4),
        "rule_counts": rule_counts,
        "scatter": points,
    }


# ----------------------------------------------------------------------
# PDF report
# ----------------------------------------------------------------------
def generate_report_pdf(state, index, notes=""):
    if not PDF_OK:
        raise RuntimeError("fpdf2 not installed")
    df = state["df"]
    if index not in df.index:
        raise KeyError("not found")
    r = df.loc[index]
    exp = get_explanation(state, index)

    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Arial", "B", 16)
    pdf.set_text_color(30, 41, 59)
    pdf.cell(0, 10, "AML Investigation Report", ln=True, align="C")
    pdf.set_font("Arial", "", 10)
    pdf.set_text_color(100, 116, 139)
    pdf.cell(0, 7, f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}", ln=True, align="C")
    pdf.ln(6)

    pdf.set_font("Arial", "B", 12)
    pdf.set_text_color(30, 41, 59)
    pdf.cell(0, 8, "Transaction Details", ln=True)
    pdf.set_font("Arial", "", 10)
    fields = [
        ("Case ID", f"AML-{datetime.now().strftime('%Y%m%d')}-{index}"),
        ("Timestamp", _json_safe(r.get("Timestamp"))),
        ("From Bank", r.get("From Bank", "")),
        ("From Account", r.get("Account", "")),
        ("To Bank", r.get("To Bank", "")),
        ("To Account", r.get("Account_1", "")),
        ("Amount", f"{float(r.get('amount', 0)):,.2f} {r.get('Receiving Currency', '')}"),
        ("Payment Format", r.get("Payment Format", "")),
        ("Risk Score", f"{float(r.get('risk_score', 0)):.1f} / 100"),
        ("Severity", r.get("severity", "")),
        ("ML Probability", f"{float(r.get('ml_prob', 0)) * 100:.1f}%"),
        ("Rules Triggered", ", ".join(triggered_for_row(r)) or "None"),
    ]
    for k, v in fields:
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Arial", "B", 10)
        pdf.multi_cell(0, 6, f"{k}: {v}")

    pdf.ln(4)
    pdf.set_font("Arial", "B", 12)
    pdf.cell(0, 8, "Risk Drivers (SHAP)", ln=True)
    pdf.set_font("Arial", "", 9)
    if exp.get("available"):
        for c in exp["contributions"][:6]:
            direction = "increases" if c["value"] > 0 else "decreases"
            pdf.cell(0, 6, f"- {c['feature']}: {direction} risk ({c['value']:+.4f})", ln=True)
    else:
        pdf.cell(0, 6, "SHAP explanation unavailable.", ln=True)

    pdf.ln(4)
    pdf.set_font("Arial", "B", 12)
    pdf.cell(0, 8, "Investigator Notes", ln=True)
    pdf.set_font("Arial", "", 10)
    pdf.multi_cell(0, 6, notes or "No notes provided.")

    pdf.ln(4)
    pdf.set_font("Arial", "B", 12)
    pdf.cell(0, 8, "Recommended Next Steps", ln=True)
    pdf.set_font("Arial", "", 10)
    steps = [
        "1. Freeze affected accounts pending review.",
        "2. Verify counterparty identities and source of funds.",
        "3. File SAR if structured layering is confirmed.",
        "4. Escalate to MLRO for transactions above $10k equivalent.",
        "5. Document investigation outcome in the case system.",
    ]
    for s in steps:
        pdf.cell(0, 6, s, ln=True)

    out = pdf.output()
    if isinstance(out, str):
        out = out.encode("latin-1")
    return bytes(out)


if __name__ == "__main__":
    state = build_from_csv(force=True)
    print(json.dumps(state["metrics"], indent=2))
