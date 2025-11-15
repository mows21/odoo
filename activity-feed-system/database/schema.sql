-- ============================================================================
-- ACTIVITY FEED SYSTEM - DATABASE SCHEMA
-- Granular visibility across all departments (Shipping, Manufacturing, Sales, etc.)
-- ============================================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ============================================================================
-- 1. DEPARTMENTS & USERS
-- ============================================================================

CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL, -- 'shipping', 'manufacturing', 'sales', 'purchasing'
  icon TEXT, -- emoji or icon name
  color TEXT, -- hex color for UI
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  department_id UUID REFERENCES departments(id),
  role TEXT, -- 'manager', 'staff', 'agent'
  avatar_url TEXT,
  notification_preferences JSONB DEFAULT '{"email": true, "push": true, "sms": false}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 2. ACTIVITY FEED (Core table)
-- ============================================================================

CREATE TABLE activities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Classification
  department_id UUID REFERENCES departments(id),
  category TEXT NOT NULL, -- 'order', 'shipment', 'manufacturing', 'purchase', 'inventory'
  action TEXT NOT NULL, -- 'created', 'updated', 'shipped', 'received', 'completed', 'cancelled'
  priority TEXT DEFAULT 'normal', -- 'low', 'normal', 'high', 'urgent'

  -- Actor (who/what did this)
  actor_type TEXT NOT NULL, -- 'user', 'agent', 'system'
  actor_id UUID, -- user_id or agent_id
  actor_name TEXT NOT NULL,

  -- Subject (what happened)
  subject_type TEXT NOT NULL, -- 'order', 'shipment', 'product', 'purchase_order', 'manufacturing_order'
  subject_id TEXT NOT NULL, -- external ID (Shopify order ID, Katana MO ID, etc.)
  subject_name TEXT,

  -- Details
  title TEXT NOT NULL, -- "Order #12345 shipped"
  description TEXT, -- "Shipped via FedEx, tracking: 123456789"
  metadata JSONB, -- Full details, custom fields

  -- External platform tracking
  platform TEXT, -- 'shopify', 'katana', 'pipedrive', 'shipstation', 'quickbooks'
  platform_url TEXT, -- Direct link to item in external platform

  -- Relationships
  parent_activity_id UUID REFERENCES activities(id), -- Link related activities
  related_order_id TEXT, -- Link all activities to an order

  -- Notifications
  notified_users UUID[], -- Array of user IDs who were notified
  read_by UUID[], -- Array of user IDs who read this

  -- Timestamps
  occurred_at TIMESTAMPTZ DEFAULT NOW(), -- When the actual event happened
  created_at TIMESTAMPTZ DEFAULT NOW(),

  -- Search optimization
  search_vector tsvector GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(subject_name, ''))
  ) STORED
);

-- Indexes for performance
CREATE INDEX idx_activities_department ON activities(department_id);
CREATE INDEX idx_activities_category ON activities(category);
CREATE INDEX idx_activities_occurred_at ON activities(occurred_at DESC);
CREATE INDEX idx_activities_actor ON activities(actor_id);
CREATE INDEX idx_activities_subject ON activities(subject_type, subject_id);
CREATE INDEX idx_activities_order ON activities(related_order_id);
CREATE INDEX idx_activities_priority ON activities(priority);
CREATE INDEX idx_activities_search ON activities USING gin(search_vector);

-- ============================================================================
-- 3. SHIPMENTS TRACKING
-- ============================================================================

CREATE TABLE shipments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Identification
  tracking_number TEXT UNIQUE NOT NULL,
  carrier TEXT NOT NULL, -- 'fedex', 'ups', 'usps'

  -- Related entities
  order_id TEXT NOT NULL,
  shipstation_id TEXT,
  shopify_order_id TEXT,

  -- Addresses
  ship_from JSONB, -- {name, address1, city, state, zip, country}
  ship_to JSONB,

  -- Status
  status TEXT DEFAULT 'pending', -- 'pending', 'in_transit', 'out_for_delivery', 'delivered', 'exception'
  estimated_delivery_date TIMESTAMPTZ,
  actual_delivery_date TIMESTAMPTZ,

  -- Package details
  weight_oz DECIMAL,
  dimensions JSONB, -- {length, width, height, units}

  -- Timeline
  shipped_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Tracking events
  tracking_events JSONB[] -- Array of {timestamp, status, location, description}
);

CREATE INDEX idx_shipments_tracking ON shipments(tracking_number);
CREATE INDEX idx_shipments_order ON shipments(order_id);
CREATE INDEX idx_shipments_status ON shipments(status);
CREATE INDEX idx_shipments_estimated_delivery ON shipments(estimated_delivery_date);

-- ============================================================================
-- 4. PURCHASE ORDERS (Raw Materials)
-- ============================================================================

CREATE TABLE purchase_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Identification
  po_number TEXT UNIQUE NOT NULL,
  katana_po_id TEXT,

  -- Supplier
  supplier_name TEXT NOT NULL,
  supplier_email TEXT,

  -- Status
  status TEXT DEFAULT 'draft', -- 'draft', 'sent', 'confirmed', 'in_transit', 'received', 'cancelled'

  -- Items
  line_items JSONB[], -- [{sku, name, quantity, unit_price, total}]
  total_amount DECIMAL,
  currency TEXT DEFAULT 'USD',

  -- Delivery
  expected_delivery_date TIMESTAMPTZ,
  actual_delivery_date TIMESTAMPTZ,
  delivery_address JSONB,

  -- Notifications
  shipper_notified BOOLEAN DEFAULT FALSE,
  receiver_notified BOOLEAN DEFAULT FALSE,
  receiver_user_id UUID REFERENCES users(id),

  -- Timestamps
  ordered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_purchase_orders_status ON purchase_orders(status);
CREATE INDEX idx_purchase_orders_expected_delivery ON purchase_orders(expected_delivery_date);
CREATE INDEX idx_purchase_orders_receiver ON purchase_orders(receiver_user_id);

-- ============================================================================
-- 5. NOTIFICATION RULES
-- ============================================================================

CREATE TABLE notification_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Rule definition
  name TEXT NOT NULL,
  description TEXT,
  enabled BOOLEAN DEFAULT TRUE,

  -- Trigger conditions
  department_id UUID REFERENCES departments(id),
  category TEXT, -- Match activities.category
  action TEXT, -- Match activities.action
  priority_threshold TEXT, -- Only notify if priority >= threshold

  -- Recipients
  recipient_type TEXT NOT NULL, -- 'user', 'role', 'department', 'custom'
  recipient_users UUID[], -- Specific users
  recipient_roles TEXT[], -- e.g., ['manager', 'staff']
  recipient_departments UUID[], -- Entire departments

  -- Notification channels
  channels JSONB DEFAULT '["in_app", "email"]'::jsonb, -- ['in_app', 'email', 'sms', 'slack']

  -- Delivery settings
  immediate BOOLEAN DEFAULT TRUE,
  digest_frequency TEXT, -- 'hourly', 'daily', 'weekly' (if not immediate)
  quiet_hours JSONB, -- {start: '22:00', end: '08:00', timezone: 'America/New_York'}

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 6. NOTIFICATIONS (Actual notifications sent)
-- ============================================================================

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Link to activity
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,

  -- Recipient
  user_id UUID REFERENCES users(id),

  -- Content
  title TEXT NOT NULL,
  message TEXT,
  action_url TEXT, -- Where to go when clicked

  -- Status
  channel TEXT NOT NULL, -- 'in_app', 'email', 'sms', 'slack'
  status TEXT DEFAULT 'pending', -- 'pending', 'sent', 'read', 'failed'

  -- Metadata
  metadata JSONB,

  -- Timestamps
  sent_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, status);
CREATE INDEX idx_notifications_activity ON notifications(activity_id);
CREATE INDEX idx_notifications_created ON notifications(created_at DESC);

-- ============================================================================
-- 7. AGENT SESSIONS (Track AI agent activities)
-- ============================================================================

CREATE TABLE agent_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Agent info
  agent_name TEXT NOT NULL, -- 'order-processor-agent', 'inventory-agent'
  agent_type TEXT NOT NULL, -- 'orchestrator', 'worker', 'monitor'

  -- Session details
  session_id TEXT UNIQUE NOT NULL,
  status TEXT DEFAULT 'running', -- 'running', 'completed', 'failed'

  -- Task
  task_description TEXT,
  input_data JSONB,
  output_data JSONB,

  -- Performance
  tokens_used INTEGER,
  cost_usd DECIMAL(10, 4),
  duration_ms INTEGER,

  -- Context
  context_size_tokens INTEGER,
  tools_used TEXT[],

  -- Results
  activities_created UUID[], -- Array of activity IDs created by this session
  error_message TEXT,

  -- Timestamps
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX idx_agent_sessions_status ON agent_sessions(status);
CREATE INDEX idx_agent_sessions_agent ON agent_sessions(agent_name);
CREATE INDEX idx_agent_sessions_started ON agent_sessions(started_at DESC);

-- ============================================================================
-- 8. VIEWS FOR COMMON QUERIES
-- ============================================================================

-- Recent activities with department info
CREATE VIEW recent_activities AS
SELECT
  a.*,
  d.name as department_name,
  d.code as department_code,
  d.color as department_color,
  u.name as actor_user_name,
  u.avatar_url as actor_avatar
FROM activities a
LEFT JOIN departments d ON a.department_id = d.id
LEFT JOIN users u ON a.actor_id = u.id
ORDER BY a.occurred_at DESC;

-- Unread notifications per user
CREATE VIEW unread_notifications AS
SELECT
  user_id,
  COUNT(*) as unread_count,
  MAX(created_at) as latest_notification
FROM notifications
WHERE status = 'sent' OR status = 'pending'
GROUP BY user_id;

-- Upcoming deliveries
CREATE VIEW upcoming_deliveries AS
SELECT
  'shipment' as type,
  tracking_number as identifier,
  order_id,
  carrier,
  status,
  estimated_delivery_date,
  ship_to
FROM shipments
WHERE status IN ('in_transit', 'out_for_delivery')
  AND estimated_delivery_date >= NOW()
UNION ALL
SELECT
  'purchase_order' as type,
  po_number as identifier,
  NULL as order_id,
  supplier_name as carrier,
  status,
  expected_delivery_date as estimated_delivery_date,
  delivery_address as ship_to
FROM purchase_orders
WHERE status IN ('sent', 'confirmed', 'in_transit')
  AND expected_delivery_date >= NOW()
ORDER BY estimated_delivery_date ASC;

-- ============================================================================
-- 9. FUNCTIONS
-- ============================================================================

-- Function to create activity and notify relevant users
CREATE OR REPLACE FUNCTION create_activity_with_notifications(
  p_department_id UUID,
  p_category TEXT,
  p_action TEXT,
  p_priority TEXT,
  p_actor_type TEXT,
  p_actor_id UUID,
  p_actor_name TEXT,
  p_subject_type TEXT,
  p_subject_id TEXT,
  p_subject_name TEXT,
  p_title TEXT,
  p_description TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_platform TEXT DEFAULT NULL,
  p_related_order_id TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
  v_activity_id UUID;
  v_rule RECORD;
  v_user_id UUID;
BEGIN
  -- Insert activity
  INSERT INTO activities (
    department_id, category, action, priority,
    actor_type, actor_id, actor_name,
    subject_type, subject_id, subject_name,
    title, description, metadata, platform, related_order_id
  ) VALUES (
    p_department_id, p_category, p_action, p_priority,
    p_actor_type, p_actor_id, p_actor_name,
    p_subject_type, p_subject_id, p_subject_name,
    p_title, p_description, p_metadata, p_platform, p_related_order_id
  ) RETURNING id INTO v_activity_id;

  -- Find matching notification rules
  FOR v_rule IN
    SELECT * FROM notification_rules
    WHERE enabled = TRUE
      AND (department_id IS NULL OR department_id = p_department_id)
      AND (category IS NULL OR category = p_category)
      AND (action IS NULL OR action = p_action)
  LOOP
    -- Create notifications for each recipient
    IF v_rule.recipient_type = 'user' THEN
      -- Notify specific users
      FOREACH v_user_id IN ARRAY v_rule.recipient_users
      LOOP
        INSERT INTO notifications (activity_id, user_id, title, message, channel)
        VALUES (v_activity_id, v_user_id, p_title, p_description, 'in_app');
      END LOOP;
    ELSIF v_rule.recipient_type = 'department' THEN
      -- Notify all users in departments
      INSERT INTO notifications (activity_id, user_id, title, message, channel)
      SELECT v_activity_id, u.id, p_title, p_description, 'in_app'
      FROM users u
      WHERE u.department_id = ANY(v_rule.recipient_departments);
    END IF;
  END LOOP;

  RETURN v_activity_id;
END;
$$ LANGUAGE plpgsql;

-- Function to mark notification as read
CREATE OR REPLACE FUNCTION mark_notification_read(p_notification_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE notifications
  SET status = 'read', read_at = NOW()
  WHERE id = p_notification_id;

  -- Also update activity's read_by array
  UPDATE activities
  SET read_by = array_append(read_by, (SELECT user_id FROM notifications WHERE id = p_notification_id))
  WHERE id = (SELECT activity_id FROM notifications WHERE id = p_notification_id);
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 10. SAMPLE DATA (for testing)
-- ============================================================================

-- Insert departments
INSERT INTO departments (name, code, icon, color) VALUES
  ('Shipping & Fulfillment', 'shipping', '📦', '#3B82F6'),
  ('Manufacturing', 'manufacturing', '🏭', '#8B5CF6'),
  ('Sales & CRM', 'sales', '💼', '#10B981'),
  ('Purchasing', 'purchasing', '🛒', '#F59E0B'),
  ('Inventory', 'inventory', '📊', '#6366F1'),
  ('Quality Control', 'quality', '✅', '#EC4899');

-- Insert sample users
INSERT INTO users (email, name, department_id, role) VALUES
  ('shipping@company.com', 'Sarah (Shipping Manager)', (SELECT id FROM departments WHERE code = 'shipping'), 'manager'),
  ('warehouse@company.com', 'Mike (Warehouse Staff)', (SELECT id FROM departments WHERE code = 'shipping'), 'staff'),
  ('production@company.com', 'John (Production Manager)', (SELECT id FROM departments WHERE code = 'manufacturing'), 'manager'),
  ('purchasing@company.com', 'Lisa (Purchasing)', (SELECT id FROM departments WHERE code = 'purchasing'), 'staff'),
  ('sales@company.com', 'Alex (Sales Rep)', (SELECT id FROM departments WHERE code = 'sales'), 'staff');

-- Insert notification rules
INSERT INTO notification_rules (name, department_id, category, action, recipient_type, recipient_departments, channels) VALUES
  (
    'Notify shipping when order ships',
    (SELECT id FROM departments WHERE code = 'shipping'),
    'shipment',
    'shipped',
    'department',
    ARRAY[(SELECT id FROM departments WHERE code = 'shipping')],
    '["in_app", "email"]'::jsonb
  ),
  (
    'Notify receiver when PO is incoming',
    (SELECT id FROM departments WHERE code = 'purchasing'),
    'purchase',
    'in_transit',
    'user',
    NULL,
    '["in_app", "email", "sms"]'::jsonb
  );

-- ============================================================================
-- 11. ROW LEVEL SECURITY (Optional - for multi-tenant)
-- ============================================================================

-- Enable RLS
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Users can see activities from their department
CREATE POLICY activities_department_access ON activities
  FOR SELECT
  USING (
    department_id IN (
      SELECT department_id FROM users WHERE id = auth.uid()
    )
  );

-- Users can see their own notifications
CREATE POLICY notifications_own_access ON notifications
  FOR SELECT
  USING (user_id = auth.uid());

-- ============================================================================
-- END OF SCHEMA
-- ============================================================================

-- Grant permissions (adjust based on your setup)
-- GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
-- GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
-- GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
