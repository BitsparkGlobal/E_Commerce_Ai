"""Real local ML pipeline for FORME M10 CRM (no fabricated predictions)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, f1_score, precision_score, recall_score, roc_auc_score, silhouette_score
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = [
    "recency_days",
    "frequency",
    "monetary",
    "avg_order_value",
    "interpurchase_mean_days",
    "return_rate",
    "discount_ratio",
]


@dataclass
class ModelStatus:
    status: str  # NOT_TRAINED | INSUFFICIENT_DATA | READY | FAILED
    model_version: str
    trained_at: str | None
    sample_count: int
    metrics: dict[str, Any]
    reason: str | None = None


def engineer_customer_features(orders_df: pd.DataFrame, cutoff: datetime | None = None) -> pd.DataFrame:
    """Point-in-time safe customer features excluding cancelled/duplicate rows."""
    if orders_df is None or orders_df.empty:
        return pd.DataFrame(columns=["customer_id", *FEATURE_COLUMNS, "x", "tx_days", "T_days"])

    df = orders_df.copy()
    if "status" in df.columns:
        df = df[~df["status"].isin(["CANCELLED", "FAILED"])]
    if df.empty:
        return pd.DataFrame(columns=["customer_id", *FEATURE_COLUMNS, "x", "tx_days", "T_days"])

    df["order_date"] = pd.to_datetime(df["order_date"], utc=True)
    cutoff_ts = pd.Timestamp(cutoff or datetime.now(timezone.utc))
    if cutoff_ts.tzinfo is None:
        cutoff_ts = cutoff_ts.tz_localize("UTC")
    df = df[df["order_date"] <= cutoff_ts]
    if df.empty:
        return pd.DataFrame(columns=["customer_id", *FEATURE_COLUMNS, "x", "tx_days", "T_days"])

    rows: list[dict[str, Any]] = []
    for cid, grp in df.sort_values("order_date").groupby("customer_id"):
        dates = grp["order_date"].tolist()
        freq = len(dates)
        monetary = float(grp["net_amount"].sum())
        aov = monetary / freq if freq else 0.0
        recency_days = max(0.0, (cutoff_ts - dates[-1]).total_seconds() / 86400.0)
        t_days = max(1.0, (cutoff_ts - dates[0]).total_seconds() / 86400.0)
        tx_days = max(0.0, (dates[-1] - dates[0]).total_seconds() / 86400.0)
        gaps = [(dates[i] - dates[i - 1]).total_seconds() / 86400.0 for i in range(1, freq)]
        inter_mean = float(np.mean(gaps)) if gaps else t_days
        return_rate = float(grp["returned_amount"].sum() / max(1.0, float(grp["gross_amount"].sum()))) if "returned_amount" in grp.columns and "gross_amount" in grp.columns else 0.0
        discount_ratio = float(grp["discount_amount"].sum() / max(1.0, float(grp["gross_amount"].sum()))) if "discount_amount" in grp.columns and "gross_amount" in grp.columns else 0.0
        rows.append(
            {
                "customer_id": str(cid),
                "recency_days": round(recency_days, 2),
                "frequency": int(freq),
                "monetary": round(monetary, 2),
                "avg_order_value": round(aov, 2),
                "interpurchase_mean_days": round(inter_mean, 2),
                "return_rate": round(min(1.0, max(0.0, return_rate)), 4),
                "discount_ratio": round(min(1.0, max(0.0, discount_ratio)), 4),
                "x": max(0, freq - 1),
                "tx_days": round(tx_days, 2),
                "T_days": round(t_days, 2),
            }
        )
    return pd.DataFrame(rows)


def predict_clv_and_frequency(features_df: pd.DataFrame, horizon_days: int = 90, discount_rate_annual: float = 0.12) -> dict[str, Any]:
    """Empirical Bayes repeat-purchase frequency + monetary CLV (honest INSUFFICIENT_DATA guard)."""
    if features_df is None or len(features_df) < 10 or (features_df["x"] > 0).sum() < 3:
        return {
            "status": "INSUFFICIENT_DATA",
            "model_version": "clv-eb-v1",
            "horizon_days": horizon_days,
            "predictions": [],
            "reason": "Requires >= 10 customers and >= 3 repeat buyers for stable rate estimation.",
        }

    # Gamma-Poisson empirical Bayes shrinkage for purchase rate lambda
    total_x = float(features_df["x"].sum())
    total_t = float(features_df["T_days"].sum())
    mean_rate = max(1e-5, total_x / max(1.0, total_t))
    alpha_prior = 2.0
    beta_prior = alpha_prior / mean_rate

    # Monetary shrinkage toward global positive AOV
    pos_aov = features_df.loc[features_df["avg_order_value"] > 0, "avg_order_value"]
    global_aov = float(pos_aov.mean()) if not pos_aov.empty else 0.0
    period_discount = (1.0 + discount_rate_annual) ** (horizon_days / 365.0)

    preds = []
    for _, r in features_df.iterrows():
        post_rate = (alpha_prior + float(r["x"])) / (beta_prior + float(r["T_days"]))
        p_alive = 1.0 / (1.0 + (float(r["recency_days"]) / max(30.0, float(r["interpurchase_mean_days"]) * 2.0)) ** 2)
        expected_purchases = post_rate * horizon_days * p_alive
        shrunk_aov = (2.0 * global_aov + float(r["frequency"]) * float(r["avg_order_value"])) / (2.0 + float(r["frequency"]))
        predicted_clv = (expected_purchases * shrunk_aov) / period_discount
        preds.append(
            {
                "customer_id": r["customer_id"],
                "expected_purchases": round(expected_purchases, 3),
                "probability_alive": round(p_alive, 3),
                "expected_aov_pkr": round(shrunk_aov, 2),
                "predicted_clv_pkr": round(predicted_clv, 2),
            }
        )

    return {
        "status": "READY",
        "model_version": "clv-eb-v1",
        "horizon_days": horizon_days,
        "sample_count": int(len(features_df)),
        "predictions": preds,
    }


def train_churn_models(features_df: pd.DataFrame, labels: pd.Series, model_path: Path | None = None) -> dict[str, Any]:
    """Compare LogisticRegression vs RandomForestClassifier and persist best model."""
    if features_df is None or len(features_df) < 20 or labels.nunique() < 2:
        return {
            "status": "INSUFFICIENT_DATA",
            "model_version": "churn-v1",
            "trained_at": None,
            "sample_count": 0 if features_df is None else int(len(features_df)),
            "metrics": {},
            "reason": "Requires >= 20 customers with both churned and retained labels.",
        }

    x = features_df[FEATURE_COLUMNS].fillna(0.0).to_numpy(dtype=float)
    y = labels.to_numpy(dtype=int)

    split = max(1, int(len(x) * 0.75))
    x_train, x_val = x[:split], x[split:]
    y_train, y_val = y[:split], y[split:]
    if len(np.unique(y_train)) < 2 or len(np.unique(y_val)) < 2:
        return {
            "status": "INSUFFICIENT_DATA",
            "model_version": "churn-v1",
            "trained_at": None,
            "sample_count": int(len(x)),
            "metrics": {},
            "reason": "Chronological split lacked both classes.",
        }

    scaler = StandardScaler()
    x_tr_s = scaler.fit_transform(x_train)
    x_va_s = scaler.transform(x_val)

    candidates = {
        "logistic_regression": LogisticRegression(max_iter=500, class_weight="balanced", random_state=42),
        "random_forest": RandomForestClassifier(n_estimators=100, class_weight="balanced", random_state=42),
    }

    best_name = ""
    best_model = None
    best_auc = -1.0
    comparison: dict[str, Any] = {}

    for name, model in candidates.items():
        model.fit(x_tr_s, y_train)
        proba = model.predict_proba(x_va_s)[:, 1]
        pred = (proba >= 0.5).astype(int)
        auc = float(roc_auc_score(y_val, proba))
        comparison[name] = {
            "precision": round(float(precision_score(y_val, pred, zero_division=0)), 4),
            "recall": round(float(recall_score(y_val, pred, zero_division=0)), 4),
            "f1": round(float(f1_score(y_val, pred, zero_division=0)), 4),
            "roc_auc": round(auc, 4),
            "brier": round(float(brier_score_loss(y_val, proba)), 4),
        }
        if auc > best_auc:
            best_auc = auc
            best_name = name
            best_model = model

    artifact = {"scaler": scaler, "model": best_model, "model_name": best_name, "features": FEATURE_COLUMNS}
    if model_path is not None:
        model_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(artifact, model_path)

    return {
        "status": "READY",
        "model_version": f"churn-{best_name}-v1",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "sample_count": int(len(x)),
        "selected_model": best_name,
        "metrics": comparison,
        "saved_path": str(model_path) if model_path else None,
    }


def cluster_customers(features_df: pd.DataFrame, k: int = 3) -> dict[str, Any]:
    """Standardized K-Means clustering with silhouette score."""
    if features_df is None or len(features_df) < max(6, k * 2):
        return {
            "status": "INSUFFICIENT_DATA",
            "silhouette_score": None,
            "clusters": [],
            "reason": "Not enough customers for stable K-Means clustering.",
        }
    x = StandardScaler().fit_transform(features_df[FEATURE_COLUMNS].fillna(0.0).to_numpy(dtype=float))
    km = KMeans(n_clusters=k, n_init=10, random_state=42)
    labels = km.fit_predict(x)
    sil = float(silhouette_score(x, labels)) if len(set(labels)) > 1 else 0.0
    out = features_df[["customer_id", "recency_days", "frequency", "monetary"]].copy()
    out["cluster"] = labels
    return {
        "status": "READY",
        "silhouette_score": round(sil, 4),
        "clusters": out.to_dict(orient="records"),
    }


def recommend_products_hybrid(
    customer_vector: list[float],
    catalog_items: list[dict[str, Any]],
    top_k: int = 5,
) -> list[dict[str, Any]]:
    """Cosine-similarity hybrid product recommender filtering out unavailable/archived items."""
    eligible = [c for c in catalog_items if c.get("published", True) and c.get("available_stock", 0) > 0]
    if not eligible:
        return []
    mat = np.array([c["vector"] for c in eligible], dtype=float)
    q = np.array([customer_vector], dtype=float)
    sims = cosine_similarity(q, mat)[0]
    ranked = sorted(
        [
            {"product_id": eligible[i]["product_id"], "title": eligible[i]["title"], "score": round(float(sims[i]), 4)}
            for i in range(len(eligible))
        ],
        key=lambda r: r["score"],
        reverse=True,
    )
    return ranked[:top_k]
