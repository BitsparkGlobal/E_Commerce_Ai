from typing import Any
import httpx
from app.core.config import get_settings


class BackendAPIClient:
    """HTTP client enforcing AI -> Backend communication via authorized NestJS APIs."""

    def __init__(self) -> None:
        settings = get_settings()
        self._base_url = settings.backend_api_url.rstrip("/")
        self._headers = {
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        if settings.backend_service_token:
            self._headers["X-Service-Token"] = settings.backend_service_token

    async def get(self, path: str, params: dict[str, Any] | None = None) -> httpx.Response:
        async with httpx.AsyncClient(base_url=self._base_url, timeout=10.0) as client:
            return await client.get(path, params=params, headers=self._headers)

    async def health(self) -> dict[str, Any]:
        try:
            response = await self.get("/health")
            return {"reachable": response.status_code == 200, "status_code": response.status_code}
        except httpx.HTTPError as exc:
            return {"reachable": False, "error": str(exc)}
