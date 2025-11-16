# Manufacturing ERP - AI Agent Orchestration System

**AI-powered orchestration for Shopify, Katana MRP, Pipedrive, ShipStation, and QuickBooks**

Built with Claude Agent SDK and MCP (Model Context Protocol) servers for parallel agent processing.

---

## 🎯 What This Does

Replaces manual, error-prone workflows across disconnected systems with **intelligent AI agents** that:

✅ Work in **parallel** across multiple platforms simultaneously
✅ Make **smart decisions** (e.g., trigger manufacturing when inventory is low)
✅ **Sync data** between Shopify, Katana, Pipedrive, ShipStation, QuickBooks
✅ **Learn from patterns** using vector embeddings for optimization
✅ **Handle errors gracefully** with retry logic and fallbacks

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Your Application                         │
│                 (Next.js / Custom Frontend)                 │
└────────────────────────┬────────────────────────────────────┘
                         │
         ┌───────────────▼──────────────────────────┐
         │   Agent Coordinator (Orchestrator)       │
         │   • Parallel agent execution             │
         │   • Workflow management                  │
         │   • Error handling & retries             │
         └───────────────┬──────────────────────────┘
                         │
         ┌───────────────▼──────────────────────────┐
         │   Claude SDK (Anthropic)                 │
         │   • Model: claude-sonnet-4-5             │
         │   • Tool calling & reasoning             │
         └───────────────┬──────────────────────────┘
                         │
         ┌───────────────▼──────────────────────────────────┐
         │   MCP Servers (Model Context Protocol)          │
         │                                                  │
         │   ┌──────────┐ ┌──────────┐ ┌──────────┐      │
         │   │ Shopify  │ │  Katana  │ │Pipedrive │      │
         │   │  Server  │ │   MRP    │ │   CRM    │      │
         │   └──────────┘ └──────────┘ └──────────┘      │
         │                                                  │
         │   ┌──────────┐ ┌──────────┐ ┌──────────┐      │
         │   │ShipStation│ │QuickBooks│ │ Supabase │      │
         │   │  Server  │ │  Server  │ │ (Vector) │      │
         │   └──────────┘ └──────────┘ └──────────┘      │
         └──────────────────────────────────────────────────┘
                         │
         ┌───────────────▼──────────────────────────┐
         │   External APIs                          │
         │   • Shopify REST API                     │
         │   • Katana MRP API                       │
         │   • Pipedrive API                        │
         │   • ShipStation API                      │
         │   • QuickBooks Online API                │
         └──────────────────────────────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- API keys for: Anthropic (Claude), Shopify, Katana, Pipedrive, ShipStation, QuickBooks
- Optional: Supabase for vector storage (recommended)

### Installation

```bash
# Clone or navigate to the project
cd mcp-orchestration

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Add your API keys to .env
nano .env
```

### Configuration

Edit `.env` with your credentials:

```bash
# Required
ANTHROPIC_API_KEY=sk-ant-...
SHOPIFY_SHOP_NAME=your-store.myshopify.com
SHOPIFY_ACCESS_TOKEN=shpat_...
KATANA_API_KEY=...
PIPEDRIVE_API_TOKEN=...
SHIPSTATION_API_KEY=...
SHIPSTATION_API_SECRET=...

# Optional (for vector storage & AI memory)
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_KEY=...
```

### Run Examples

```bash
# Run demo of all workflows
npm run dev demo

# Process a specific order
npm run dev order SHOP-12345

# Optimize manufacturing
npm run dev manufacturing

# Qualify sales lead
npm run dev sales 789

# Smart inventory reordering
npm run dev reorder
```

---

## 📦 Workflows

### 1. Order-to-Delivery Workflow

**Trigger**: New Shopify order
**Duration**: 2-5 minutes (vs 30-60 min manual)

```typescript
await agentCoordinator.orchestrateOrderWorkflow('SHOP-12345');
```

**What It Does**:
1. **Parallel** validation (Shopify + Katana + Pipedrive)
2. Creates manufacturing order if inventory low
3. Generates purchase orders for missing materials
4. Prepares shipping label in ShipStation
5. Updates all systems with tracking info
6. Creates QuickBooks invoice

**See**: `examples/workflow-1-order-processing.md`

---

### 2. Manufacturing Optimization

**Trigger**: Scheduled (daily) or on-demand
**Duration**: 5-10 minutes

```typescript
await agentCoordinator.orchestrateManufacturingOptimization();
```

**What It Does**:
1. Analyzes work-in-progress in Katana
2. Identifies bottlenecks & delays
3. Optimizes production schedule
4. Forecasts material needs
5. Suggests supplier purchase orders

---

### 3. Sales Pipeline Automation

**Trigger**: New Pipedrive deal or manual
**Duration**: 1-3 minutes

```typescript
await agentCoordinator.orchestrateSalesPipeline('deal-id-123');
```

**What It Does**:
1. Qualifies lead using AI scoring
2. Recommends products from Shopify catalog
3. Checks inventory & manufacturing capacity
4. Generates professional quote
5. Schedules follow-up activities

---

### 4. Smart Inventory Reordering

**Trigger**: Scheduled (weekly) or on-demand
**Duration**: 10-15 minutes

```typescript
await agentCoordinator.orchestrateSmartReordering();
```

**What It Does**:
1. Forecasts demand from historical Shopify orders
2. Analyzes current Katana inventory
3. Calculates optimal reorder points
4. Groups purchase orders by supplier
5. Generates PO recommendations

---

## 🧠 MCP Servers

Each platform has a dedicated MCP server that exposes tools for AI agents:

### Shopify Server
```typescript
Tools:
  - shopify_get_orders
  - shopify_get_order
  - shopify_get_products
  - shopify_update_inventory
  - shopify_get_customers
  - shopify_create_fulfillment
```

### Katana MRP Server
```typescript
Tools:
  - katana_get_manufacturing_orders
  - katana_create_manufacturing_order
  - katana_get_inventory
  - katana_get_bom
  - katana_update_inventory
  - katana_get_purchase_orders
  - katana_create_purchase_order
```

### Pipedrive CRM Server
```typescript
Tools:
  - pipedrive_get_deals
  - pipedrive_create_deal
  - pipedrive_update_deal
  - pipedrive_get_persons
  - pipedrive_create_person
  - pipedrive_get_activities
  - pipedrive_create_activity
  - pipedrive_get_pipeline_stats
```

### ShipStation Server
```typescript
Tools:
  - shipstation_get_orders
  - shipstation_create_label
  - shipstation_get_shipments
  - shipstation_track_shipment
  - shipstation_get_carriers
  - shipstation_void_label
  - shipstation_import_order
```

---

## 🎨 Extending the System

### Add a New Workflow

1. Create new method in `orchestrator/agent-coordinator.ts`:

```typescript
async orchestrateCustomWorkflow(): Promise<any> {
  const tasks: AgentTask[] = [
    {
      id: 'task-1',
      name: 'My Custom Agent',
      description: 'Do something intelligent...',
      tools: ['shopify_get_products', 'katana_get_inventory'],
      priority: 1,
    },
  ];

  return await this.executeParallel(tasks);
}
```

2. Add command to `orchestrator/index.ts`:

```typescript
case 'custom':
  await agentCoordinator.orchestrateCustomWorkflow();
  break;
```

3. Run it:

```bash
npm run dev custom
```

### Add a New MCP Server

1. Create `servers/myplatform-server.ts` (follow existing patterns)
2. Implement `getTools()` and `executeTool()` methods
3. Export the server class
4. Use in workflows by referencing tool names

---

## 🔮 AI Features

### Vector Search (with Supabase)

Store and search historical data using embeddings:

```typescript
// Find similar past orders
const { data: similarOrders } = await supabase.rpc('match_orders', {
  query_embedding: orderEmbedding,
  match_threshold: 0.8,
  match_count: 10
});

// AI learns from successful patterns
const insights = await claude.analyzePatterns(similarOrders);
```

### Parallel Agent Processing

Execute multiple agents simultaneously:

```typescript
// All run in parallel - completes in time of slowest agent
const [validation, inventory, crm] = await Promise.all([
  validateOrder(orderId),
  checkInventory(orderId),
  updateCRM(orderId)
]);
```

### Error Handling & Retries

```typescript
async executeWithRetry(task: AgentTask, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await this.executeAgent(task);
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await sleep(2 ** i * 1000); // Exponential backoff
    }
  }
}
```

---

## 📊 Performance

| Workflow | Manual Time | AI Time | Speedup |
|----------|-------------|---------|---------|
| Order Processing | 30-60 min | 2-5 min | 10-30x |
| Manufacturing Planning | 2-4 hours | 5-10 min | 20-40x |
| Lead Qualification | 15-30 min | 1-3 min | 10-20x |
| Inventory Reordering | 1-2 hours | 10-15 min | 6-12x |

---

## 🔒 Security

- API keys stored in `.env` (never committed)
- All API calls use HTTPS
- Supabase Row Level Security (RLS) for data access
- QuickBooks OAuth2 for secure accounting access

---

## 📚 Resources

- [Claude Agent SDK Documentation](https://github.com/anthropics/anthropic-sdk-typescript)
- [MCP Protocol Specification](https://modelcontextprotocol.io)
- [Shopify API Docs](https://shopify.dev/docs/api)
- [Katana MRP API](https://developer.katanamrp.com/)
- [Pipedrive API](https://developers.pipedrive.com/)
- [ShipStation API](https://www.shipstation.com/docs/api/)

---

## 🤝 Contributing

Want to add more platforms or workflows? PRs welcome!

1. Fork the repo
2. Create feature branch
3. Add MCP server or workflow
4. Test thoroughly
5. Submit PR

---

## 📝 License

MIT License - feel free to use in your manufacturing business!

---

## 🆘 Support

Questions? Open an issue or reach out!

**Built with ❤️ using Claude Sonnet 4.5 and MCP**
