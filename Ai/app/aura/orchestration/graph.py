from __future__ import annotations

import re
import time
import uuid
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, TypedDict

from langgraph.graph import END, StateGraph

from app.aura.agents.registry import agent_registry
from app.aura.core.types import (
    AuraCitation,
    AuraInteractionState,
    AuraOrchestrateRequest,
    AuraOrchestrateResponse,
    AuraRiskLevel,
    HybridSearchRequest,
    UICommand,
)
from app.aura.inference.llm_engine import llm_engine
from app.aura.retrieval.hybrid_rag import rag_store
from app.aura.voice.voice_pipeline import normalize_for_speech


class GraphState(TypedDict, total=False):
    req: AuraOrchestrateRequest
    trace_id: str
    t0: float
    language: str
    intent: str
    entities: dict[str, Any]
    selected_agent: str
    risk_level: AuraRiskLevel
    requires_approval: bool
    citations: list[AuraCitation]
    planned_tools: list[dict[str, Any]]
    ui_commands: list[UICommand]
    deterministic_calculations: dict[str, Any]
    workflow_draft: dict[str, Any] | None
    missing_information: list[str]
    display_summary: str
    spoken_summary: str
    llm_mode: str
    state: AuraInteractionState
    updated_context: dict[str, Any]


_URDU_SCRIPT_RE = re.compile(r"[\u0600-\u06FF]")
_ROMAN_URDU_MARKERS = {"aaj", "kitne", "dikhao", "karo", "hain", "unmein", "inmein", "mera", "meri", "batao", "chahiye", "rupay"}
_CITIES = ["karachi", "lahore", "islamabad", "rawalpindi", "faisalabad", "multan", "peshawar", "quetta"]
_COLORS = ["black", "blue", "white", "red", "green", "navy", "beige", "grey", "gray", "olive", "brown"]
_SIZES = ["xs", "s", "m", "l", "xl", "xxl", "small", "medium", "large"]


def _detect_language(text: str) -> str:
    if _URDU_SCRIPT_RE.search(text):
        return "ur"
    tokens = set(re.findall(r"[a-z]+", text.lower()))
    if tokens & _ROMAN_URDU_MARKERS:
        return "roman-ur"
    return "en"


def _extract_entities(text: str, prev_filters: dict[str, Any]) -> dict[str, Any]:
    lower = text.lower()
    entities: dict[str, Any] = {}

    for city in _CITIES:
        if city in lower:
            entities["city"] = city.title()
            break
    for color in _COLORS:
        if re.search(rf"\b{color}\b", lower):
            entities["color"] = color.title()
            break

    found_sizes: list[str] = []
    size_map = {"small": "S", "medium": "M", "large": "L"}
    for sz in _SIZES:
        if re.search(rf"\b{sz}\b", lower):
            mapped = size_map.get(sz, sz.upper())
            if mapped not in found_sizes:
                found_sizes.append(mapped)
    if found_sizes:
        entities["sizes"] = found_sizes

    below_m = re.search(r"(?:below|under|less than|<)\s*(\d+)", lower)
    if below_m:
        entities["max_available_qty"] = int(below_m.group(1))

    above_m = re.search(r"(?:above|over|more than|greater than|>)\s*(?:rs\.?|pkr)?\s*([\d,]+)", lower)
    if above_m:
        entities["min_amount"] = int(above_m.group(1).replace(",", ""))

    price_m = re.search(r"(?:price[d]?(?:\s+at)?|regular\s+price)\s*(?:rs\.?|pkr)?\s*([\d,]+(?:\.\d+)?)", lower)
    if price_m:
        entities["regular_price"] = float(price_m.group(1).replace(",", ""))

    disc_m = re.search(r"(\d+(?:\.\d+)?)\s*(?:%|percent)", lower)
    if disc_m:
        entities["discount_percent"] = float(disc_m.group(1))

    if "cod" in lower:
        entities["payment_method"] = "COD"
    if "pending" in lower:
        entities["status"] = "PENDING"
    if "today" in lower or "aaj" in lower:
        entities["date_range"] = "today"
    if "cancel" in lower:
        entities["cancel_requested"] = True

    # Carry forward pronoun-based context when user refines previous query
    if any(w in lower for w in ["unmein", "inmein", "only ", "now show", "those", "them"]) and prev_filters:
        for k, v in prev_filters.items():
            entities.setdefault(k, v)

    return entities


def _node_parse(state: GraphState) -> GraphState:
    req = state["req"]
    lang = _detect_language(req.prompt)
    entities = _extract_entities(req.prompt, req.active_filters)
    return {
        "trace_id": f"aura_{uuid.uuid4().hex[:12]}",
        "t0": time.perf_counter(),
        "language": lang,
        "entities": entities,
        "missing_information": [],
        "planned_tools": [],
        "ui_commands": [],
        "deterministic_calculations": {},
        "workflow_draft": None,
    }


def _node_classify(state: GraphState) -> GraphState:
    text = state["req"].prompt.lower()
    if "cancel" in text and ("action" in text or "that" in text):
        return {"intent": "CANCEL_ACTION", "selected_agent": "executive", "risk_level": AuraRiskLevel.LEVEL_0, "requires_approval": False}
    if any(w in text for w in ["whenever", "workflow", "automation", "if a customer completes"]):
        return {"intent": "PREPARE_AUTOMATION", "selected_agent": "automation", "risk_level": AuraRiskLevel.LEVEL_3, "requires_approval": True}
    if any(w in text for w in ["policy", "can a customer return", "exchange policy", "shipping policy", "size chart"]):
        return {"intent": "POLICY_QA", "selected_agent": "returns" if "return" in text or "exchange" in text else "logistics", "risk_level": AuraRiskLevel.LEVEL_0, "requires_approval": False}
    if any(w in text for w in ["create", "prepare a product", "draft product"]):
        return {"intent": "PREPARE_PRODUCT", "selected_agent": "product", "risk_level": AuraRiskLevel.LEVEL_3, "requires_approval": True}
    if any(w in text for w in ["issue refund", "approve refund", "process refund", "delete product", "adjust stock"]):
        return {"intent": "HIGH_IMPACT_ACTION", "selected_agent": "returns" if "refund" in text else "inventory", "risk_level": AuraRiskLevel.LEVEL_5, "requires_approval": True}
    if any(w in text for w in ["stock", "inventory", "low stock", "reorder", "replenish", "run out"]):
        return {"intent": "INVENTORY_QUERY", "selected_agent": "inventory", "risk_level": AuraRiskLevel.LEVEL_2, "requires_approval": False}
    if any(w in text for w in ["picking", "warehouse", "bin", "rack", "route"]):
        return {"intent": "WAREHOUSE_QUERY", "selected_agent": "warehouse", "risk_level": AuraRiskLevel.LEVEL_2, "requires_approval": False}
    if any(w in text for w in ["order", "orders", "cod"]):
        return {"intent": "ORDER_QUERY", "selected_agent": "order", "risk_level": AuraRiskLevel.LEVEL_2, "requires_approval": False}
    if any(w in text for w in ["courier", "shipping", "tcs", "leopards", "postex", "shipment", "delivery"]):
        return {"intent": "LOGISTICS_QUERY", "selected_agent": "logistics", "risk_level": AuraRiskLevel.LEVEL_2, "requires_approval": False}
    if any(w in text for w in ["customer", "vip", "rfm", "churn", "segment", "clv"]):
        return {"intent": "CRM_QUERY", "selected_agent": "crm", "risk_level": AuraRiskLevel.LEVEL_2, "requires_approval": False}
    if any(w in text for w in ["health", "gpu", "vram", "ram", "cpu", "system", "model status"]):
        return {"intent": "SYSTEM_HEALTH", "selected_agent": "system", "risk_level": AuraRiskLevel.LEVEL_1, "requires_approval": False}

    # Fallback keyword score against agent registry
    best_id = "executive"
    best_score = 0
    for agent in agent_registry.list_all():
        if not agent.enabled:
            continue
        score = sum(1 for kw in agent.keywords if kw in text)
        if score > best_score:
            best_score = score
            best_id = agent.id
    return {"intent": "EXECUTIVE_SUMMARY", "selected_agent": best_id, "risk_level": AuraRiskLevel.LEVEL_1, "requires_approval": False}


def _node_retrieve(state: GraphState) -> GraphState:
    req = state["req"]
    res = rag_store.search(
        HybridSearchRequest(
            query=req.prompt,
            organization_id=req.organization_id,
            user_permissions=req.user_permissions,
            collection=req.collection,
            top_k=4,
            rrf_k=60,
        )
    )
    return {"citations": res.citations}


def _node_plan(state: GraphState) -> GraphState:
    intent = state["intent"]
    entities = state["entities"]
    tools: list[dict[str, Any]] = []
    commands: list[UICommand] = []
    calcs: dict[str, Any] = {}
    workflow: dict[str, Any] | None = None
    missing: list[str] = []
    requires_approval = state.get("requires_approval", False)

    if intent == "CANCEL_ACTION":
        return {
            "planned_tools": [],
            "ui_commands": [UICommand(type="CANCEL_PENDING_ACTION")],
            "display_summary": "Pending action cancelled. No business record was modified.",
            "spoken_summary": "Cancelled. No changes were made.",
            "state": AuraInteractionState.IDLE,
        }

    if intent == "PREPARE_PRODUCT":
        reg = entities.get("regular_price")
        disc = entities.get("discount_percent", 0.0)
        if reg is not None:
            reg_d = Decimal(str(reg))
            disc_d = Decimal(str(disc))
            sale_d = (reg_d * (Decimal("100") - disc_d) / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            calcs = {
                "currency": "PKR",
                "regular_price": float(reg_d),
                "discount_percent": float(disc_d),
                "sale_price": float(sale_d),
                "discount_amount": float(reg_d - sale_d),
            }
        else:
            missing.append("regular_price")
        if not entities.get("sizes"):
            missing.append("sizes")
        missing.extend(["cost_price", "initial_stock_by_warehouse"])
        tools.append({"name": "prepare_product_draft", "args": {**entities, **calcs}, "risk": "LEVEL_3"})
        commands.append(UICommand(type="POPULATE_FORM", route="/admin/products/create", payload={**entities, **calcs}))
        display = (
            f"Prepared product draft: {entities.get('color', 'Custom')} garment, "
            f"sizes {', '.join(entities.get('sizes', ['TBD']))}. "
            + (f"Regular PKR {calcs['regular_price']:,.0f}, {calcs['discount_percent']:g}% off → Sale PKR {calcs['sale_price']:,.0f}." if calcs else "Pricing needed.")
        )
        spoken = display + " Please review the missing fields before saving."
        return {
            "planned_tools": tools,
            "ui_commands": commands,
            "deterministic_calculations": calcs,
            "missing_information": missing,
            "display_summary": display,
            "spoken_summary": normalize_for_speech(spoken),
            "requires_approval": True,
            "state": AuraInteractionState.APPROVAL_REQUIRED,
        }

    if intent == "PREPARE_AUTOMATION":
        min_amt = entities.get("min_amount", 25000)
        workflow = {
            "name": f"VIP Promotion Rule (≥3 orders & >PKR {min_amt:,})",
            "status": "DRAFT",
            "nodes": [
                {"id": "n1", "type": "trigger", "position": {"x": 220, "y": 20}, "data": {"label": "Order Completed", "event": "ORDER_COMPLETED"}},
                {"id": "n2", "type": "condition", "position": {"x": 220, "y": 130}, "data": {"label": "Completed Orders >= 3"}},
                {"id": "n3", "type": "condition", "position": {"x": 220, "y": 240}, "data": {"label": f"Net Spending > PKR {min_amt:,}"}},
                {"id": "n4", "type": "action", "position": {"x": 100, "y": 360}, "data": {"label": "Add VIP Tag"}},
                {"id": "n5", "type": "action", "position": {"x": 340, "y": 360}, "data": {"label": "Create Follow-up Task"}},
            ],
            "edges": [
                {"id": "e1", "source": "n1", "target": "n2"},
                {"id": "e2", "source": "n2", "target": "n3", "label": "Yes"},
                {"id": "e3", "source": "n3", "target": "n4", "label": "Yes"},
                {"id": "e4", "source": "n3", "target": "n5", "label": "Yes"},
            ],
        }
        tools.append({"name": "prepare_automation_workflow", "args": {"min_amount": min_amt}, "risk": "LEVEL_3"})
        commands.append(UICommand(type="NAVIGATE", route="/admin/customers/automations", payload={"workflow_draft": workflow}))
        display = f"Prepared automation draft: on ORDER_COMPLETED, if completed orders ≥ 3 and net spending > PKR {min_amt:,}, add VIP tag and create follow-up task."
        return {
            "planned_tools": tools,
            "ui_commands": commands,
            "workflow_draft": workflow,
            "display_summary": display,
            "spoken_summary": normalize_for_speech(display + " Review and approve to activate."),
            "requires_approval": True,
            "state": AuraInteractionState.APPROVAL_REQUIRED,
        }

    if intent == "INVENTORY_QUERY":
        tools.append({"name": "get_low_stock_products", "args": entities, "risk": "LEVEL_1"})
        commands.append(
            UICommand(
                type="APPLY_FILTER",
                route="/admin/inventory/stock",
                filters=entities,
                sort={"field": "available", "dir": "asc"},
            )
        )
        display = "Navigating to Inventory Explorer with your requested filters and sorting by lowest available stock."
        return {
            "planned_tools": tools,
            "ui_commands": commands,
            "display_summary": display,
            "spoken_summary": normalize_for_speech(display),
            "state": AuraInteractionState.EXECUTING,
            "updated_context": entities,
        }

    if intent == "ORDER_QUERY":
        tools.append({"name": "search_orders", "args": entities, "risk": "LEVEL_1"})
        commands.append(UICommand(type="APPLY_FILTER", route="/admin/orders/all", filters=entities))
        display = f"Filtering Orders Explorer with {entities or {'scope': 'all'}}."
        return {
            "planned_tools": tools,
            "ui_commands": commands,
            "display_summary": display,
            "spoken_summary": normalize_for_speech("Opening Orders Explorer with your filters."),
            "state": AuraInteractionState.EXECUTING,
            "updated_context": entities,
        }

    if intent == "WAREHOUSE_QUERY":
        tools.append({"name": "get_picking_route", "args": entities, "risk": "LEVEL_1"})
        commands.append(UICommand(type="NAVIGATE", route="/admin/warehouses"))
        display = "Opening Warehouse Management to inspect capacity, bin occupancy, and optimized picking routes."
        return {
            "planned_tools": tools,
            "ui_commands": commands,
            "display_summary": display,
            "spoken_summary": normalize_for_speech(display),
            "state": AuraInteractionState.EXECUTING,
        }

    if intent == "CRM_QUERY":
        tools.append({"name": "get_customer_segments", "args": entities, "risk": "LEVEL_1"})
        commands.append(UICommand(type="APPLY_FILTER", route="/admin/customers/all", filters=entities))
        display = f"Opening CRM Explorer with customer filters: {entities or {'scope': 'all'}}."
        return {
            "planned_tools": tools,
            "ui_commands": commands,
            "display_summary": display,
            "spoken_summary": normalize_for_speech("Opening Customer Explorer with your requested filters."),
            "state": AuraInteractionState.EXECUTING,
            "updated_context": entities,
        }

    if intent == "LOGISTICS_QUERY":
        tools.append({"name": "compare_courier_rates", "args": entities, "risk": "LEVEL_1"})
        commands.append(UICommand(type="NAVIGATE", route="/admin/shipping"))
        display = "Opening Shipping & Logistics workspace to compare configured Pakistani courier services and status."
        return {
            "planned_tools": tools,
            "ui_commands": commands,
            "display_summary": display,
            "spoken_summary": normalize_for_speech(display),
            "state": AuraInteractionState.EXECUTING,
        }

    if intent == "HIGH_IMPACT_ACTION":
        requires_approval = True
        tools.append({"name": "approval_gated_action", "args": {"prompt": state["req"].prompt, **entities}, "risk": "LEVEL_5"})
        display = "This is a Level 5 financial or inventory operation. Explicit authorized approval is required before execution."
        return {
            "planned_tools": tools,
            "ui_commands": [],
            "display_summary": display,
            "spoken_summary": normalize_for_speech(display),
            "requires_approval": requires_approval,
            "state": AuraInteractionState.APPROVAL_REQUIRED,
        }

    if intent == "POLICY_QA":
        cits = state.get("citations", [])
        if cits:
            top = cits[0]
            display = f"Grounded answer from '{top.title}' (v{top.version}, section: {top.section}, page {top.page}): {top.excerpt}"
            spoken = f"According to {top.title}, section {top.section}: {top.excerpt[:200]}"
        else:
            display = "No matching authorized policy document was found in the knowledge base. Upload or index the relevant policy document under /admin/aura/knowledge."
            spoken = "I could not find an authorized policy document matching that question."
        return {
            "planned_tools": [],
            "ui_commands": [],
            "display_summary": display,
            "spoken_summary": normalize_for_speech(spoken),
            "state": AuraInteractionState.SUCCESS if cits else AuraInteractionState.IDLE,
        }

    # EXECUTIVE_SUMMARY / SYSTEM_HEALTH
    tools.append({"name": "get_business_summary" if intent != "SYSTEM_HEALTH" else "get_system_health", "args": {}, "risk": "LEVEL_1"})
    display = "Ready with live business intelligence from authoritative NestJS services."
    return {
        "planned_tools": tools,
        "ui_commands": [UICommand(type="NAVIGATE", route="/admin/dashboard" if intent != "SYSTEM_HEALTH" else "/admin/aura/performance")],
        "display_summary": display,
        "spoken_summary": normalize_for_speech(display),
        "state": AuraInteractionState.SUCCESS,
    }


def _build_graph():
    g = StateGraph(GraphState)
    g.add_node("parse", _node_parse)
    g.add_node("classify", _node_classify)
    g.add_node("retrieve", _node_retrieve)
    g.add_node("plan", _node_plan)
    g.set_entry_point("parse")
    g.add_edge("parse", "classify")
    g.add_edge("classify", "retrieve")
    g.add_edge("retrieve", "plan")
    g.add_edge("plan", END)
    return g.compile()


_compiled_graph = _build_graph()


async def orchestrate_aura(req: AuraOrchestrateRequest) -> AuraOrchestrateResponse:
    result: GraphState = _compiled_graph.invoke({"req": req})
    llm_st = llm_engine.status()
    display_summary = result.get("display_summary", "")
    spoken_summary = result.get("spoken_summary", "")
    llm_mode = llm_st["mode"]

    # Grounded live local LLM generation (qwen3:4b via Ollama) using ONLY verified MySQL metrics & RAG excerpts
    if llm_st["available"] and result["intent"] not in {"CANCEL_ACTION", "PREPARE_AUTOMATION", "PREPARE_PRODUCT", "HIGH_IMPACT_ACTION"}:
        cits = result.get("citations", [])
        rag_block = (
            "\n".join(f"- [{c.title} p.{c.page}]: {c.excerpt[:260]}" for c in cits[:3])
            if cits
            else "No matching knowledge documents retrieved."
        )
        metrics_block = str(req.business_context) if req.business_context else "No live metrics passed."
        sys_prompt = (
            "You are AURA, FORME's concise, executive luxury fashion AI assistant. "
            "Answer in 1-3 clear, natural sentences matching the user's language (English, Urdu, or Roman Urdu). "
            "Use ONLY the verified live database metrics and retrieved policy excerpts below. "
            "Never invent numbers, products, orders, or policies."
        )
        user_prompt = (
            f"User question: {req.prompt}\n\n"
            f"Verified live MySQL metrics (PKR): {metrics_block}\n\n"
            f"Authorized knowledge excerpts:\n{rag_block}\n\n"
            "Provide a direct, accurate spoken-ready executive answer."
        )
        gen = await llm_engine.generate(user_prompt, system_prompt=sys_prompt, max_tokens=220)
        if gen.get("ok") and gen.get("text"):
            display_summary = gen["text"]
            spoken_summary = normalize_for_speech(gen["text"])
            llm_mode = f"{gen['provider']}:{gen['model']}"

    elapsed_ms = round((time.perf_counter() - result["t0"]) * 1000, 2)

    return AuraOrchestrateResponse(
        trace_id=result["trace_id"],
        intent=result["intent"],
        language=result["language"],
        selected_agent=result["selected_agent"],
        risk_level=result["risk_level"],
        requires_approval=result.get("requires_approval", False),
        state=result.get("state", AuraInteractionState.SUCCESS),
        spoken_summary=spoken_summary,
        display_summary=display_summary,
        planned_tools=result.get("planned_tools", []),
        ui_commands=result.get("ui_commands", []),
        citations=result.get("citations", []),
        deterministic_calculations=result.get("deterministic_calculations", {}),
        workflow_draft=result.get("workflow_draft"),
        missing_information=result.get("missing_information", []),
        llm_mode=llm_mode,
        latency_ms=elapsed_ms,
        updated_context=result.get("updated_context", req.active_filters),
    )
