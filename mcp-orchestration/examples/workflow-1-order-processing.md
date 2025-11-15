# Workflow 1: Order-to-Delivery Processing

## Overview
Complete automated workflow from Shopify order to shipped delivery, orchestrating across all platforms.

## Flow Diagram

```
Shopify Order Received
        │
        ├─► Agent 1 (Parallel) ──► Validate order in Shopify
        │                          • Check payment
        │                          • Verify customer data
        │                          • Validate shipping address
        │
        ├─► Agent 2 (Parallel) ──► Check inventory in Katana
        │                          • Current stock levels
        │                          • Reserved quantities
        │                          • Lead times
        │
        └─► Agent 3 (Parallel) ──► Update CRM in Pipedrive
                                   • Create/update deal
                                   • Log activity
                                   • Move to "Order Confirmed"

        [Wait for all 3 agents to complete]

        ┌─► If inventory OK:
        │   └─► Agent 4 ──► ShipStation
        │                   • Import order
        │                   • Select carrier
        │                   • Create label
        │
        └─► If inventory low:
            ├─► Agent 5 ──► Katana: Create Manufacturing Order
            │               • Calculate materials needed
            │               • Schedule production
            │
            └─► Agent 6 ──► Katana: Create Purchase Orders
                            • Identify missing materials
                            • Generate POs to suppliers

        [After manufacturing/shipping ready]

        ├─► Agent 7 ──► ShipStation: Create label & ship
        │
        ├─► Agent 8 ──► Shopify: Mark as fulfilled
        │
        ├─► Agent 9 ──► QuickBooks: Create invoice
        │
        └─► Agent 10 ──► Pipedrive: Update deal to "Delivered"
```

## Agents Involved

| Agent | Platform | Action | Priority |
|-------|----------|--------|----------|
| Order Validator | Shopify | Validate order data | 1 (Parallel) |
| Inventory Checker | Katana | Check stock availability | 1 (Parallel) |
| CRM Updater | Pipedrive | Update deal & activities | 1 (Parallel) |
| Manufacturing Planner | Katana | Create MO if needed | 2 (Conditional) |
| Purchase Planner | Katana | Create POs for materials | 2 (Conditional) |
| Shipping Coordinator | ShipStation | Prepare shipping | 3 (Sequential) |
| Fulfillment Agent | Shopify | Mark fulfilled | 4 (Sequential) |
| Accounting Agent | QuickBooks | Invoice creation | 4 (Parallel) |
| CRM Closer | Pipedrive | Final update | 5 (Sequential) |

## Example Code

```typescript
import { agentCoordinator } from './orchestrator/agent-coordinator';

async function processOrder(shopifyOrderId: string) {
  const result = await agentCoordinator.orchestrateOrderWorkflow(shopifyOrderId);

  console.log(`Order ${shopifyOrderId} processed:`, result);
  // Output:
  // {
  //   order_id: "SHOP-12345",
  //   phases: {
  //     validation: { status: 'success', ... },
  //     manufacturing: null, // or 'created' if needed
  //     shipping: { status: 'success', tracking: 'USPS...', ... }
  //   },
  //   status: 'completed'
  // }
}
```

## Benefits

✅ **Parallel Processing**: 3 agents run simultaneously (validation, inventory, CRM)
✅ **Smart Decisions**: Automatically creates MOs if inventory low
✅ **Error Handling**: Each agent can fail independently
✅ **Real-time Updates**: All platforms stay in sync
✅ **Customer Communication**: Automated emails via Shopify & Pipedrive

## Timeline

- **Without AI Orchestration**: 30-60 minutes (manual)
- **With AI Orchestration**: 2-5 minutes (automated)
- **Speedup**: 10-30x faster

## Error Scenarios

1. **Payment Failed**: Agent 1 detects, stops workflow, updates Pipedrive
2. **Out of Stock**: Agents 5 & 6 trigger manufacturing + purchasing
3. **Invalid Address**: Agent 1 flags, creates Pipedrive task for manual review
4. **Shipping Error**: Agent 7 retries with alternative carrier
