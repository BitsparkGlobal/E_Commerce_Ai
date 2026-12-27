from __future__ import annotations

from app.aura.core.types import AgentSpec, AuraRiskLevel

DEFAULT_AGENTS: list[AgentSpec] = [
    AgentSpec(
        id="executive",
        name="Executive Intelligence Agent",
        module="M01",
        description="Daily business briefings, revenue & profit summaries, KPI comparisons, and anomaly explanations.",
        risk_ceiling=AuraRiskLevel.LEVEL_2,
        tools=["get_business_summary", "get_dashboard_metrics", "generate_dashboard_report", "navigate_dashboard", "highlight_dashboard_widget"],
        keywords=["summary", "briefing", "revenue", "sales", "profit", "dashboard", "report", "kpi", "compare", "aaj", "overview", "attention"],
    ),
    AgentSpec(
        id="product",
        name="Product Intelligence Agent",
        module="M02-M04",
        description="Product search, draft creation, SKU proposals, discount math, variant generation, and duplicate detection.",
        risk_ceiling=AuraRiskLevel.LEVEL_3,
        tools=["search_products", "get_product_details", "prepare_product_draft", "get_product_variants", "navigate_dashboard", "apply_table_filters"],
        keywords=["product", "shirt", "t-shirt", "jeans", "hoodie", "kurta", "sku", "variant", "price", "discount", "catalog", "collection", "category", "create product"],
    ),
    AgentSpec(
        id="inventory",
        name="Inventory Intelligence Agent",
        module="M05",
        description="Live stock balances, low-stock detection, demand forecasting, EOQ/reorder points, and valuation.",
        risk_ceiling=AuraRiskLevel.LEVEL_5,
        tools=["get_inventory_balance", "get_low_stock_products", "forecast_inventory_demand", "calculate_reorder_quantity", "apply_table_filters", "navigate_dashboard"],
        keywords=["inventory", "stock", "reorder", "replenish", "low stock", "out of stock", "forecast", "fifo", "valuation", "units", "dead stock"],
    ),
    AgentSpec(
        id="warehouse",
        name="Warehouse Intelligence Agent",
        module="M06",
        description="Warehouse capacity, bin lookup, 2-opt picking route visualization, and stock transfer drafts.",
        risk_ceiling=AuraRiskLevel.LEVEL_5,
        tools=["get_warehouse_capacity", "get_picking_route", "prepare_stock_transfer", "navigate_dashboard"],
        keywords=["warehouse", "bin", "rack", "zone", "picking", "route", "transfer", "cycle count", "barcode", "label", "karachi warehouse"],
    ),
    AgentSpec(
        id="order",
        name="Order Intelligence Agent",
        module="M07",
        description="Order search, COD filtering, manual order drafts, status tracking, and cancellation analysis.",
        risk_ceiling=AuraRiskLevel.LEVEL_5,
        tools=["search_orders", "get_order_details", "prepare_manual_order", "get_customer_orders", "apply_table_filters", "navigate_dashboard"],
        keywords=["order", "orders", "cod", "pending", "checkout", "cart", "coupon", "paid", "cancel", "fulfillment", "kitne orders"],
    ),
    AgentSpec(
        id="logistics",
        name="Logistics Intelligence Agent",
        module="M08",
        description="Pakistani courier rate comparisons, tracking status, COD settlement, and rider assignment.",
        risk_ceiling=AuraRiskLevel.LEVEL_4,
        tools=["compare_courier_rates", "get_shipping_status", "get_cod_settlement", "navigate_dashboard"],
        keywords=["shipping", "courier", "tcs", "leopards", "postex", "trax", "blueex", "m&p", "delivery", "rider", "shipment", "awb", "tracking", "settlement"],
    ),
    AgentSpec(
        id="returns",
        name="Returns & Refund Intelligence Agent",
        module="M09",
        description="Return policy eligibility, refund ceilings, exchange recommendations, and high-return-rate analysis.",
        risk_ceiling=AuraRiskLevel.LEVEL_5,
        tools=["get_return_eligibility", "calculate_refundable_amount", "navigate_dashboard", "apply_table_filters"],
        keywords=["return", "returns", "refund", "exchange", "rma", "policy", "store credit", "defective", "quarantine", "size mismatch"],
    ),
    AgentSpec(
        id="crm",
        name="CRM Intelligence Agent",
        module="M10",
        description="Customer 360°, RFM segmentation, CLV/churn analysis, recommendations, and duplicate detection.",
        risk_ceiling=AuraRiskLevel.LEVEL_3,
        tools=["get_customer_360", "get_customer_rfm", "get_customer_churn", "get_customer_recommendations", "get_customer_segments", "prepare_customer_segment", "navigate_dashboard"],
        keywords=["customer", "customers", "crm", "vip", "rfm", "churn", "clv", "segment", "cohort", "retention", "duplicate", "measurement"],
    ),
    AgentSpec(
        id="automation",
        name="Automation Intelligence Agent",
        module="M10/M24",
        description="Converts natural-language business rules into validated @xyflow/react workflow drafts.",
        risk_ceiling=AuraRiskLevel.LEVEL_4,
        tools=["prepare_automation_workflow", "navigate_dashboard"],
        keywords=["whenever", "workflow", "automation", "automate", "trigger", "follow-up task", "classify", "rule"],
    ),
    AgentSpec(
        id="system",
        name="System Intelligence Agent",
        module="M24",
        description="Monitors API health, MySQL, Redis, Qdrant, local LLM runtime, memory, CPU/GPU, and queues.",
        risk_ceiling=AuraRiskLevel.LEVEL_1,
        tools=["get_system_health", "get_resource_snapshot"],
        keywords=["health", "gpu", "ram", "vram", "cpu", "redis", "mysql", "qdrant", "ollama", "latency", "queue", "status", "system"],
    ),
]


class AgentRegistry:
    """Modular registry supporting M01-M10 plus future M11-M30 agent registration."""

    def __init__(self) -> None:
        self._agents: dict[str, AgentSpec] = {a.id: a for a in DEFAULT_AGENTS}

    def list_all(self) -> list[AgentSpec]:
        return list(self._agents.values())

    def get(self, agent_id: str) -> AgentSpec | None:
        return self._agents.get(agent_id)

    def register(self, spec: AgentSpec) -> AgentSpec:
        self._agents[spec.id] = spec
        return spec

    def set_enabled(self, agent_id: str, enabled: bool) -> AgentSpec | None:
        agent = self._agents.get(agent_id)
        if not agent:
            return None
        updated = agent.model_copy(update={"enabled": enabled})
        self._agents[agent_id] = updated
        return updated


agent_registry = AgentRegistry()
