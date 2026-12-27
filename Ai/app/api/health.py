from datetime import datetime, timezone
from fastapi import APIRouter
from app.core.config import get_settings
from app.services.backend_client import BackendAPIClient

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("")
async def health_check() -> dict[str, object]:
    settings = get_settings()
    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.app_env,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/backend")
async def backend_connectivity() -> dict[str, object]:
    client = BackendAPIClient()
    result = await client.health()
    return {
        "status": "ok" if result.get("reachable") else "degraded",
        "backend": result,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
