from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from app.crm_ml import (
    cluster_customers,
    engineer_customer_features,
    predict_clv_and_frequency,
    recommend_products_hybrid,
    train_churn_models,
)


def _make_synthetic_orders(n_customers: int = 40) -> tuple[pd.DataFrame, pd.Series]:
    rng = np.random.default_rng(42)
    base = datetime(2026, 1, 1, tzinfo=timezone.utc)
    rows = []
    labels = {}
    for cid in range(n_customers):
        churned = cid % 2 == 0
        freq = int(rng.integers(1, 3) if churned else rng.integers(3, 8))
        for j in range(freq):
            day_offset = int(rng.integers(1, 120) if churned else rng.integers(150, 320))
            gross = float(rng.integers(2000, 9000))
            disc = gross * 0.1
            rows.append(
                {
                    "customer_id": f"CUS-{cid:03d}",
                    "order_date": base + timedelta(days=day_offset + j * 2),
                    "gross_amount": gross,
                    "discount_amount": disc,
                    "returned_amount": 0.0,
                    "net_amount": gross - disc,
                    "status": "DELIVERED",
                }
            )
        labels[f"CUS-{cid:03d}"] = 1 if churned else 0
    df = pd.DataFrame(rows)
    feats = engineer_customer_features(df, cutoff=base + timedelta(days=340))
    y = feats["customer_id"].map(labels)
    return feats, y


def test_insufficient_data_on_empty_dataset() -> None:
    empty_feats = engineer_customer_features(pd.DataFrame())
    assert empty_feats.empty
    clv = predict_clv_and_frequency(empty_feats)
    assert clv["status"] == "INSUFFICIENT_DATA"
    churn = train_churn_models(empty_feats, pd.Series(dtype=int))
    assert churn["status"] == "INSUFFICIENT_DATA"
    clusters = cluster_customers(empty_feats)
    assert clusters["status"] == "INSUFFICIENT_DATA"


def test_ml_training_persistence_and_inference(tmp_path: Path) -> None:
    feats, y = _make_synthetic_orders(40)
    assert len(feats) == 40

    clv = predict_clv_and_frequency(feats, horizon_days=90)
    assert clv["status"] == "READY"
    assert len(clv["predictions"]) == 40
    assert all(p["predicted_clv_pkr"] >= 0 for p in clv["predictions"])

    model_file = tmp_path / "churn_model.joblib"
    churn = train_churn_models(feats, y, model_path=model_file)
    assert churn["status"] == "READY"
    assert model_file.exists()
    assert churn["selected_model"] in {"logistic_regression", "random_forest"}

    clusters = cluster_customers(feats, k=3)
    assert clusters["status"] == "READY"
    assert clusters["silhouette_score"] is not None


def test_hybrid_product_recommender_filters_unavailable() -> None:
    recs = recommend_products_hybrid(
        customer_vector=[1.0, 0.0, 1.0],
        catalog_items=[
            {"product_id": "p1", "title": "Black Cotton Tee", "vector": [1.0, 0.0, 1.0], "published": True, "available_stock": 10},
            {"product_id": "p2", "title": "Out Of Stock Tee", "vector": [1.0, 0.0, 1.0], "published": True, "available_stock": 0},
            {"product_id": "p3", "title": "Archived Hoodie", "vector": [1.0, 0.0, 1.0], "published": False, "available_stock": 50},
            {"product_id": "p4", "title": "Beige Linen Shirt", "vector": [0.2, 1.0, 0.3], "published": True, "available_stock": 5},
        ],
        top_k=3,
    )
    ids = [r["product_id"] for r in recs]
    assert "p2" not in ids and "p3" not in ids
    assert ids[0] == "p1"
