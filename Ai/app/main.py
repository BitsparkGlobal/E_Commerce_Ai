from typing import Any

import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.api.health import router as health_router
from app.aura.router import router as aura_router
from app.core.config import get_settings
from app.crm_ml import (
    cluster_customers,
    engineer_customer_features,
    predict_clv_and_frequency,
    recommend_products_hybrid,
)

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router, prefix="/api/v1")
app.include_router(aura_router, prefix="/api/v1")


class ClvRequest(BaseModel):
    orders: list[dict[str, Any]] = Field(default_factory=list)
    horizon_days: int = Field(default=90, ge=7, le=730)


class RecommendRequest(BaseModel):
    customer_vector: list[float]
    catalog_items: list[dict[str, Any]] = Field(default_factory=list)
    top_k: int = Field(default=5, ge=1, le=50)


@app.post("/api/v1/ml/crm/clv")
async def ml_crm_clv(req: ClvRequest) -> dict[str, Any]:
    feats = engineer_customer_features(pd.DataFrame(req.orders))
    return predict_clv_and_frequency(feats, horizon_days=req.horizon_days)


@app.post("/api/v1/ml/crm/cluster")
async def ml_crm_cluster(req: ClvRequest) -> dict[str, Any]:
    feats = engineer_customer_features(pd.DataFrame(req.orders))
    return cluster_customers(feats, k=3)


@app.post("/api/v1/ml/crm/recommend")
async def ml_crm_recommend(req: RecommendRequest) -> dict[str, Any]:
    return {
        "items": recommend_products_hybrid(
            req.customer_vector, req.catalog_items, top_k=req.top_k
        )
    }


@app.get("/")
async def root() -> dict[str, str]:
    return {"service": settings.app_name, "status": "running", "docs": "/docs"}
