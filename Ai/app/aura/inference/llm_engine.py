from __future__ import annotations

import os
from typing import Any

import httpx


class LocalLLMEngine:
    """
    Provider-independent local LLM engine supporting Ollama, llama.cpp server,
    or any OpenAI-compatible local endpoint. Gracefully reports offline status
    when no local model runtime is installed or reachable — never fabricates output.
    """

    def __init__(self) -> None:
        self.ollama_url = os.getenv("AURA_OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
        self.openai_compat_url = os.getenv("AURA_LOCAL_LLM_URL", "").rstrip("/")
        self.default_model = os.getenv("AURA_LLM_MODEL", "qwen3:4b")
        self.temperature = float(os.getenv("AURA_LLM_TEMPERATURE", "0.2"))

    def status(self) -> dict[str, Any]:
        # Probe Ollama first
        try:
            with httpx.Client(timeout=1.2) as client:
                r = client.get(f"{self.ollama_url}/api/tags")
                if r.status_code == 200:
                    models = [m.get("name") for m in r.json().get("models", []) if m.get("name")]
                    return {
                        "available": bool(models),
                        "provider": "ollama",
                        "endpoint": self.ollama_url,
                        "active_model": self.default_model if self.default_model in models else (models[0] if models else None),
                        "installed_models": models,
                        "mode": "local_llm" if models else "runtime_empty",
                    }
        except Exception:
            pass

        # Probe configured OpenAI-compatible local endpoint
        if self.openai_compat_url:
            try:
                with httpx.Client(timeout=1.2) as client:
                    r = client.get(f"{self.openai_compat_url}/v1/models")
                    if r.status_code == 200:
                        data = r.json().get("data", [])
                        models = [m.get("id") for m in data if m.get("id")]
                        return {
                            "available": True,
                            "provider": "openai_compatible_local",
                            "endpoint": self.openai_compat_url,
                            "active_model": models[0] if models else self.default_model,
                            "installed_models": models,
                            "mode": "local_llm",
                        }
            except Exception:
                pass

        return {
            "available": False,
            "provider": "none",
            "endpoint": None,
            "active_model": None,
            "installed_models": [],
            "mode": "deterministic_offline",
            "note": (
                "No local LLM runtime (Ollama / llama.cpp) is currently running. "
                "AURA operates in deterministic orchestration + Hybrid RAG mode."
            ),
        }

    async def generate(
        self,
        prompt: str,
        system_prompt: str = "",
        max_tokens: int = 384,
    ) -> dict[str, Any]:
        st = self.status()
        if not st["available"] or not st["active_model"]:
            return {
                "ok": False,
                "mode": "deterministic_offline",
                "text": None,
                "provider": st["provider"],
                "model": None,
            }

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                if st["provider"] == "ollama":
                    r = await client.post(
                        f"{self.ollama_url}/api/chat",
                        json={
                            "model": st["active_model"],
                            "messages": [
                                {"role": "system", "content": f"{system_prompt} /no_think"},
                                {"role": "user", "content": prompt},
                            ],
                            "stream": False,
                            "think": False,
                            "options": {
                                "temperature": self.temperature,
                                "num_predict": max_tokens,
                                "num_ctx": 2048,
                            },
                        },
                    )
                    r.raise_for_status()
                    body = r.json()
                    import re
                    raw_text = (body.get("message", {}).get("content") or body.get("response") or "").strip()
                    clean_text = re.sub(r"<think>.*?</think>", "", raw_text, flags=re.DOTALL).strip()
                    return {
                        "ok": bool(clean_text),
                        "mode": "local_llm",
                        "text": clean_text,
                        "provider": "ollama",
                        "model": st["active_model"],
                        "eval_count": body.get("eval_count"),
                    }
                r = await client.post(
                    f"{self.openai_compat_url}/v1/chat/completions",
                    json={
                        "model": st["active_model"],
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": prompt},
                        ],
                        "temperature": self.temperature,
                        "max_tokens": max_tokens,
                    },
                )
                r.raise_for_status()
                body = r.json()
                text = body["choices"][0]["message"]["content"].strip()
                return {
                    "ok": True,
                    "mode": "local_llm",
                    "text": text,
                    "provider": "openai_compatible_local",
                    "model": st["active_model"],
                }
        except Exception as exc:
            return {
                "ok": False,
                "mode": "deterministic_offline",
                "text": None,
                "error": str(exc),
                "provider": st["provider"],
                "model": st["active_model"],
            }


llm_engine = LocalLLMEngine()
