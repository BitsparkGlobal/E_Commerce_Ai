from __future__ import annotations

import asyncio
import ctypes
import os
import platform
import shutil
import subprocess
from datetime import datetime
from typing import Any

from app.aura.core.types import ResourceSnapshot


def _get_memory_mb() -> tuple[float, float, float]:
    """Return (total_mb, available_mb, used_percent) without requiring psutil."""
    if platform.system() == "Windows":
        class MEMORYSTATUSEX(ctypes.Structure):
            _fields_ = [
                ("dwLength", ctypes.c_ulong),
                ("dwMemoryLoad", ctypes.c_ulong),
                ("ullTotalPhys", ctypes.c_ulonglong),
                ("ullAvailPhys", ctypes.c_ulonglong),
                ("ullTotalPageFile", ctypes.c_ulonglong),
                ("ullAvailPageFile", ctypes.c_ulonglong),
                ("ullTotalVirtual", ctypes.c_ulonglong),
                ("ullAvailVirtual", ctypes.c_ulonglong),
                ("sullAvailExtendedVirtual", ctypes.c_ulonglong),
            ]

        stat = MEMORYSTATUSEX()
        stat.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
        ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(stat))
        total = stat.ullTotalPhys / (1024 * 1024)
        avail = stat.ullAvailPhys / (1024 * 1024)
        return round(total, 1), round(avail, 1), float(stat.dwMemoryLoad)

    try:
        info: dict[str, int] = {}
        with open("/proc/meminfo", "r", encoding="utf-8") as fh:
            for line in fh:
                parts = line.split()
                if len(parts) >= 2:
                    info[parts[0].rstrip(":")] = int(parts[1])
        total = info.get("MemTotal", 0) / 1024
        avail = info.get("MemAvailable", 0) / 1024
        pct = round((1 - avail / total) * 100, 1) if total > 0 else 0.0
        return round(total, 1), round(avail, 1), pct
    except OSError:
        return 0.0, 0.0, 0.0


def _detect_gpu() -> tuple[str | None, float | None, float | None, float | None]:
    """Query nvidia-smi directly; returns Nones if unavailable."""
    nvidia = shutil.which("nvidia-smi")
    if not nvidia:
        return None, None, None, None
    try:
        out = subprocess.check_output(
            [
                nvidia,
                "--query-gpu=name,memory.total,memory.free",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.DEVNULL,
            timeout=3,
            text=True,
        ).strip()
        if not out:
            return None, None, None, None
        first_line = out.splitlines()[0]
        name, total_s, free_s = [p.strip() for p in first_line.split(",")[:3]]
        total = float(total_s)
        free = float(free_s)
        used_pct = round((1 - free / total) * 100, 1) if total > 0 else 0.0
        return name, total, free, used_pct
    except (subprocess.SubprocessError, ValueError, OSError):
        return None, None, None, None


class AuraResourceManager:
    """Hardware-aware concurrency, memory guard, and priority scheduler."""

    def __init__(self, max_concurrent_jobs: int = 2, min_free_ram_mb: float = 512.0):
        self.max_concurrent_jobs = max_concurrent_jobs
        self.min_free_ram_mb = min_free_ram_mb
        self._semaphore = asyncio.Semaphore(max_concurrent_jobs)
        self._active_jobs = 0
        self._queue_depth = 0
        self._loaded_models: dict[str, dict[str, Any]] = {}

    def register_model(self, model_id: str, meta: dict[str, Any]) -> None:
        self._loaded_models[model_id] = {
            **meta,
            "loaded_at": datetime.utcnow().isoformat() + "Z",
        }

    def unload_model(self, model_id: str) -> bool:
        return self._loaded_models.pop(model_id, None) is not None

    def snapshot(
        self,
        llm_runtime_available: bool = False,
        llm_provider: str = "none",
        active_model: str | None = None,
    ) -> ResourceSnapshot:
        ram_total, ram_avail, ram_pct = _get_memory_mb()
        gpu_name, vram_total, vram_free, vram_pct = _detect_gpu()
        disk = shutil.disk_usage(os.getcwd())
        return ResourceSnapshot(
            timestamp=datetime.utcnow().isoformat() + "Z",
            os=f"{platform.system()} {platform.release()}",
            cpu_cores=os.cpu_count() or 1,
            ram_total_mb=ram_total,
            ram_available_mb=ram_avail,
            ram_used_percent=ram_pct,
            disk_free_gb=round(disk.free / (1024**3), 2),
            gpu_name=gpu_name,
            vram_total_mb=vram_total,
            vram_free_mb=vram_free,
            vram_used_percent=vram_pct,
            llm_runtime_available=llm_runtime_available,
            llm_provider=llm_provider,
            active_model=active_model,
            queue_depth=self._queue_depth,
            active_jobs=self._active_jobs,
        )

    def can_load_heavy_model(self, required_ram_mb: float = 2500.0) -> tuple[bool, str]:
        _, ram_avail, _ = _get_memory_mb()
        if ram_avail < required_ram_mb + self.min_free_ram_mb:
            return (
                False,
                f"Insufficient free RAM ({ram_avail:.0f} MB available; requires {required_ram_mb + self.min_free_ram_mb:.0f} MB incl. headroom).",
            )
        return True, "OK"


resource_manager = AuraResourceManager()
