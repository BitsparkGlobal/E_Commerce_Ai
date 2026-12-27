from __future__ import annotations

import io
import os
from typing import Any


def extract_text_from_file_bytes(filename: str, data: bytes) -> dict[str, Any]:
    """
    Safely extract structured text from PDF, DOCX, XLSX, CSV, TXT, MD, HTML, JSON
    without executing embedded scripts, macros, or formulas.
    """
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ".txt"

    if ext in {".txt", ".md", ".csv", ".html", ".htm", ".json"}:
        return {
            "parser": "utf8_text",
            "pages": 1,
            "text": data.decode("utf-8", errors="replace"),
        }

    if ext == ".pdf":
        try:
            import fitz  # PyMuPDF

            doc = fitz.open(stream=data, filetype="pdf")
            parts: list[str] = []
            for idx, page in enumerate(doc, start=1):
                txt = page.get_text("text").strip()
                if txt:
                    parts.append(f"--- PAGE {idx} ---\n\n{txt}")
            doc.close()
            return {
                "parser": "pymupdf",
                "pages": max(len(parts), 1),
                "text": "\n\n".join(parts),
            }
        except ImportError:
            return {"parser": "unavailable", "error": "PyMuPDF not installed yet", "pages": 0, "text": ""}

    if ext == ".docx":
        try:
            import docx

            document = docx.Document(io.BytesIO(data))
            lines: list[str] = []
            for p in document.paragraphs:
                if p.text.strip():
                    prefix = "# " if p.style and "Heading" in (p.style.name or "") else ""
                    lines.append(f"{prefix}{p.text.strip()}")
            for table in document.tables:
                for row in table.rows:
                    lines.append(" | ".join(cell.text.strip().replace("\n", " ") for cell in row.cells))
            return {
                "parser": "python-docx",
                "pages": 1,
                "text": "\n\n".join(lines),
            }
        except ImportError:
            return {"parser": "unavailable", "error": "python-docx not installed yet", "pages": 0, "text": ""}

    if ext == ".xlsx":
        try:
            import openpyxl

            wb = openpyxl.load_workbook(io.BytesIO(data), data_only=True, read_only=True)
            parts: list[str] = []
            for sheet in wb.sheetnames:
                ws = wb[sheet]
                rows_txt: list[str] = [f"# Sheet: {sheet}"]
                for row in ws.iter_rows(values_only=True):
                    vals = ["" if v is None else str(v) for v in row]
                    if any(v.strip() for v in vals):
                        rows_txt.append(" | ".join(vals))
                parts.append("\n".join(rows_txt))
            wb.close()
            return {
                "parser": "openpyxl",
                "pages": max(len(parts), 1),
                "text": "\n\n".join(parts),
            }
        except ImportError:
            return {"parser": "unavailable", "error": "openpyxl not installed yet", "pages": 0, "text": ""}

    return {
        "parser": "unsupported",
        "error": f"Format {ext} requires OCR or is unsupported.",
        "pages": 0,
        "text": "",
    }


def doc_parser_capabilities() -> dict[str, bool]:
    def _has(mod: str) -> bool:
        import importlib.util
        return importlib.util.find_spec(mod) is not None

    return {
        "pdf_pymupdf": _has("fitz"),
        "docx_python_docx": _has("docx"),
        "xlsx_openpyxl": _has("openpyxl"),
        "qdrant_client": _has("qdrant_client"),
        "fastembed_onnx": _has("fastembed"),
        "faster_whisper": _has("faster_whisper"),
        "model_cache_dir": os.getenv("FASTEMBED_CACHE_PATH", r"D:\AURA_MODELS\hf_cache"),
    }
