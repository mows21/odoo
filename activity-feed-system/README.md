# Activity Feed System - Granular Department Visibility

**Real-time activity tracking across all departments with automatic notifications**

Complete system for monitoring: Shipping, Manufacturing, Sales, Purchasing, Inventory, Quality Control

---

## 🎯 What This Does

Provides **granular visibility** into every department's activities:

- ✅ **Shipping**: Track when orders are shipped, in transit, delivered
- ✅ **Manufacturing**: Monitor production orders from creation to completion
- ✅ **Purchasing**: See raw material orders and incoming deliveries
- ✅ **Inventory**: Watch stock levels update in real-time
- ✅ **Sales**: Follow deals from lead to won
- ✅ **Quality**: Track inspection results and issues

**Plus automatic notifications:**
- 📧 Email alerts for high-priority events
- 📱 SMS for urgent deliveries (shipper/receiver)
- 💬 Slack integration
- 🔔 In-app real-time updates

---

## 🏗️ Architecture

```
┌────────────────────────────────────────────────────────┐
│   EXTERNAL PLATFORMS (Data Sources)                   │
│   • Shopify (Orders)                                   │
│   • Katana MRP (Manufacturing, Purchasing)             │
│   • ShipStation (Shipments, Tracking)                  │
│   • Pipedrive (Sales, Deals)                          │
│   • QuickBooks (Invoicing)                            │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│   ACTIVITY LOGGER AGENTS (MCP Integration)             │
│   • Monitor webhooks from all platforms                │
│   • Normalize data into unified activity format        │
│   • Log to Supabase with proper categorization        │
│   • Trigger notification rules                        │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│   SUPABASE DATABASE (PostgreSQL + Realtime)            │
│   ┌──────────────────────────────────────────────┐   │
│   │  • activities (main feed table)               │   │
│   │  • shipments (tracking details)               │   │
│   │  • purchase_orders (incoming materials)       │   │
│   │  • notifications (delivery queue)             │   │
│   │  • departments, users, notification_rules     │   │
│   └──────────────────────────────────────────────┘   │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│   REALTIME NOTIFICATION SYSTEM                         │
│   • Supabase Realtime (WebSocket subscriptions)       │
│   • Email (Nodemailer)                                 │
│   • SMS (Twilio)                                       │
│   • Slack (Webhooks)                                   │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│   FRONTEND UI (Next.js + React)                        │
│   • Activity Feed Dashboard (real-time updates)        │
│   • Department filters & search                        │
│   • Upcoming deliveries widget                         │
│   • Notification center                                │
└────────────────────────────────────────────────────────┘
```

---

## 📊 Database Schema

### Core Tables

**`activities`** - Main activity feed
- Tracks all events across departments
- Links to external platforms (Shopify order ID, Katana MO ID, etc.)
- Stores actor (who), subject (what), action (how)
- Full-text search enabled
- Real-time subscriptions enabled

**`shipments`** - Tracking details
- Tracking numbers, carrier info
- Status updates (pending → in_transit → delivered)
- Estimated vs actual delivery dates
- Linked to orders

**`purchase_orders`** - Raw material tracking
- PO numbers, supplier details
- Delivery expectations
- Receiver notifications
- Status tracking

**`notifications`** - Delivery queue
- Links to activities
- Multiple channels (email, SMS, Slack, in-app)
- Read/unread tracking
- Delivery status

**`agent_sessions`** - AI agent analytics
- Token usage tracking
- Cost per session
- Performance metrics
- Tools used

---

## 🚀 Quick Start

### 1. Set Up Database

```bash
# Run the schema.sql in your Supabase project
psql $DATABASE_URL < database/schema.sql

# Or in Supabase SQL Editor:
# Copy contents of database/schema.sql and execute
```

### 2. Configure Environment

```bash
# .env
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=eyJhbG...
SUPABASE_SERVICE_KEY=eyJhbG...

# Email (optional)
EMAIL_USER=your@gmail.com
EMAIL_PASS=app-specific-password
EMAIL_FROM=notifications@yourcompany.com

# SMS (optional)
TWILIO_ACCOUNT_SID=ACxxx...
TWILIO_AUTH_TOKEN=xxx...
TWILIO_PHONE_NUMBER=+1234567890

# Your app
APP_URL=https://yourapp.com
```

### 3. Install Dependencies

```bash
npm install @supabase/supabase-js @anthropic-ai/sdk
npm install nodemailer twilio  # for notifications
```

### 4. Integrate with MCP Servers

```typescript
import { activityLogger } from './agents/activity-logger-agent';

// In your Shopify webhook handler
app.post('/webhooks/shopify/orders/create', async (req, res) => {
  const order = req.body;

  // Log activity
  await activityLogger.monitorShopify({
    event: 'orders/create',
    ...order
  });

  res.status(200).send('OK');
});

// In your ShipStation webhook handler
app.post('/webhooks/shipstation/shipment-shipped', async (req, res) => {
  const shipment = req.body;

  // Log activity + notify receiver automatically
  await activityLogger.monitorShipStation({
    event: 'shipment_shipped',
    ...shipment
  });

  res.status(200).send('OK');
});
```

### 5. Add UI to Your App

```tsx
import ActivityFeedDashboard from './ui/ActivityFeedDashboard';

export default function DashboardPage() {
  const { data: session } = useSession();

  return (
    <ActivityFeedDashboard userId={session.user.id} />
  );
}
```

---

## 📱 Features

### Real-Time Updates

Activities appear **instantly** in the UI when:
- ✅ Order placed in Shopify
- ✅ Manufacturing order created in Katana
- ✅ Shipment shipped via ShipStation
- ✅ Raw materials in transit
- ✅ Deal won in Pipedrive
- ✅ Inventory updated

### Automatic Notifications

**Receivers get notified when:**
```typescript
// Example: Purchase Order in transit
{
  title: "🚚 Raw Materials Arriving: PO-12345",
  message: "Supplier: Acme Corp, Expected: 2025-12-01",
  channels: ["in_app", "email", "sms"],  // Multi-channel
  priority: "high"
}
```

**Shippers get notified when:**
```typescript
// Example: Order shipped
{
  title: "📦 Order #54321 shipped!",
  message: "Carrier: FedEx, Tracking: 123456789",
  channels: ["in_app", "email"],
  action_url: "/shipments/123456789"
}
```

### Granular Filtering

Filter by:
- Department (Shipping, Manufacturing, Sales, etc.)
- Category (Order, Shipment, Purchase, etc.)
- Priority (Urgent, High, Normal, Low)
- Date range
- Full-text search

---

## 🤖 AI Agent Integration

### Track Agent Performance

```typescript
// Log an agent session
await activityLogger.logAgentSession({
  agentName: 'order-processor-agent',
  agentType: 'orchestrator',
  taskDescription: 'Process order #12345 end-to-end',
  tokensUsed: 15000,
  costUsd: 0.45,
  durationMs: 8500,
  toolsUsed: ['shopify_get_order', 'katana_create_mo', 'shipstation_create_label'],
  status: 'completed'
});
```

**View in dashboard:**
- Agent costs per session
- Token usage trends
- Most used tools
- Success/failure rates

---

## 📈 Example Activities

### Shipping Department

```
📦 Order #12345 shipped!
   Carrier: FedEx Ground, Tracking: 789456123
   Est. Delivery: Dec 1, 2025
   🤖 Shipping Agent → Shipment 789456123
   via shipstation • 2 minutes ago

🚚 Package delivered: Order #12340
   Successfully delivered to customer
   👤 FedEx → Shipment 789456120
   via shipstation • 3 hours ago
```

### Manufacturing Department

```
🏭 Manufacturing order created for Widget X
   Quantity: 500, Due: Dec 5, 2025
   🤖 Production Agent → MO-789
   via katana • 15 minutes ago

⚙️ Production started for Widget X
   Manufacturing order is now in progress
   👤 John Smith → MO-789
   via katana • 1 hour ago

✅ Production completed for Widget X
   500 units manufactured successfully
   🤖 Katana MRP → MO-789
   via katana • 5 hours ago
```

### Purchasing Department

```
🛒 Purchase order PO-456 created
   Supplier: Acme Materials, Total: $2,500
   🤖 Purchasing Agent → PO-456
   via katana • 30 minutes ago

🚚 Raw materials incoming: PO-456
   Expected delivery: Nov 30, 2025
   📧 Receiver notified via email & SMS
   👤 Supplier → PO-456
   via katana • 2 hours ago

✅ Raw materials received: PO-456
   All items received and checked in
   👤 Mike (Warehouse Staff) → PO-456
   via katana • 1 day ago
```

---

## 🔔 Notification Rules

Define custom notification rules:

```typescript
// Example: Notify purchasing manager when raw materials are incoming
{
  name: "Incoming materials alert",
  department: "purchasing",
  category: "purchase",
  action: "in_transit",
  recipient_type: "role",
  recipient_roles: ["manager", "staff"],
  channels: ["in_app", "email", "sms"],
  immediate: true
}
```

Rules are automatically applied when activities are created.

---

## 🎨 UI Features

### Activity Feed
- Real-time updates via WebSocket
- Read/unread tracking
- Priority badges
- Department color coding
- Platform icons (Shopify, Katana, etc.)
- Expandable details

### Upcoming Deliveries Widget
- Shows shipments in transit
- Shows incoming purchase orders
- Sorted by estimated delivery date
- Status indicators

### Filters
- Department dropdown
- Category dropdown
- Priority dropdown
- Search (full-text)

---

## 🔒 Security

**Row Level Security (RLS):**
- Users only see activities from their department
- Users only see their own notifications
- Department managers see all activities in their dept

**Authentication:**
- Supabase Auth integration
- JWT-based sessions
- Secure API routes

---

## 📊 Analytics

**Track:**
- Activities per department
- Response times
- Agent performance
- Token usage & costs
- Notification delivery rates
- User engagement

**Export:**
- CSV reports
- GraphQL queries
- REST API endpoints

---

## 🛠️ Customization

### Add New Department

```sql
INSERT INTO departments (name, code, icon, color) VALUES
  ('Customer Service', 'support', '💬', '#EC4899');
```

### Add Custom Activity Type

```typescript
await activityLogger.logActivity({
  department: 'support',
  category: 'ticket',
  action: 'resolved',
  priority: 'normal',
  actorType: 'user',
  actorName: 'Sarah Johnson',
  subjectType: 'support_ticket',
  subjectId: 'TICKET-123',
  subjectName: 'Shipping delay inquiry',
  title: 'Support ticket resolved',
  description: 'Customer issue resolved within SLA',
  platform: 'zendesk'
});
```

### Add Webhook Integration

```typescript
// New platform integration
async function monitorMyPlatform(data: any) {
  await activityLogger.logActivity({
    department: 'custom',
    category: 'event',
    action: data.action,
    // ... rest of fields
    platform: 'my-platform'
  });
}
```

---

## 🚦 Deployment

### Option 1: Supabase + Vercel

```bash
# Deploy to Vercel
vercel deploy

# Set environment variables in Vercel dashboard
# Database runs on Supabase (already hosted)
```

### Option 2: Self-Hosted

```bash
# Docker Compose
docker-compose up -d

# Includes:
# - PostgreSQL with Supabase extensions
# - Realtime server
# - API server
# - Web UI
```

---

## 📚 API Reference

### Create Activity

```typescript
POST /api/activities

{
  "department": "shipping",
  "category": "shipment",
  "action": "shipped",
  "priority": "high",
  "title": "Order #12345 shipped",
  "description": "FedEx tracking: 123456",
  "relatedOrderId": "12345"
}
```

### Get Activities

```typescript
GET /api/activities?department=shipping&limit=50

// Returns recent_activities view with all metadata
```

### Mark as Read

```typescript
POST /api/activities/:id/read

// Updates read_by array for the activity
```

---

## 🎯 Next Steps

1. **Set up database** (5 minutes)
2. **Configure webhooks** from your platforms (30 minutes)
3. **Add UI to your app** (1 hour)
4. **Test notifications** (30 minutes)
5. **Customize for your workflows** (ongoing)

---

## 💡 Pro Tips

1. **Start with one department** - Get shipping working first, then add others
2. **Use agent sessions** - Track AI costs and performance from day 1
3. **Set up digests** - Daily email summaries for non-urgent activities
4. **Monitor delivery rates** - Make sure notifications are reaching users
5. **Add platform links** - Direct links to Shopify orders, Katana MOs, etc.

---

## 🤝 Integration with Existing MCP System

This activity feed integrates seamlessly with the MCP orchestration system:

```typescript
// In your existing MCP orchestrator
import { activityLogger } from './activity-feed-system/agents/activity-logger-agent';

async function orchestrateOrderWorkflow(orderId: string) {
  const startTime = Date.now();

  // Run your existing parallel agents
  const results = await Promise.all([...]);

  // Log the orchestration session
  await activityLogger.logAgentSession({
    agentName: 'order-orchestrator',
    agentType: 'orchestrator',
    taskDescription: `Process order ${orderId}`,
    tokensUsed: 45000,  // Sum of all sub-agents
    costUsd: 1.35,
    durationMs: Date.now() - startTime,
    toolsUsed: ['shopify', 'katana', 'shipstation'],
    status: 'completed'
  });

  return results;
}
```

---

**Built with ❤️ for manufacturing teams who need real-time visibility** 🏭📦
