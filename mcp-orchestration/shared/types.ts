// Shared types across MCP servers

export interface MCPTool {
  name: string;
  description: string;
  input_schema: {
    type: string;
    properties: Record<string, any>;
    required?: string[];
  };
}

export interface MCPResponse {
  content: Array<{
    type: string;
    text?: string;
    data?: any;
  }>;
}

// Domain models
export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  shopify_id?: string;
  pipedrive_id?: string;
  quickbooks_id?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description?: string;
  price: number;
  shopify_id?: string;
  katana_id?: string;
  quickbooks_id?: string;
}

export interface SalesOrder {
  id: string;
  order_number: string;
  customer_id: string;
  items: OrderItem[];
  total: number;
  status: 'pending' | 'confirmed' | 'manufacturing' | 'shipped' | 'delivered';
  shopify_order_id?: string;
  katana_order_id?: string;
  shipstation_order_id?: string;
}

export interface OrderItem {
  product_id: string;
  quantity: number;
  price: number;
}

export interface ManufacturingOrder {
  id: string;
  sales_order_id: string;
  product_id: string;
  quantity: number;
  status: 'draft' | 'confirmed' | 'in_progress' | 'done';
  start_date?: Date;
  end_date?: Date;
  katana_id?: string;
}

export interface Shipment {
  id: string;
  order_id: string;
  tracking_number?: string;
  carrier?: string;
  status: 'pending' | 'shipped' | 'in_transit' | 'delivered';
  shipstation_id?: string;
}

export interface Invoice {
  id: string;
  order_id: string;
  customer_id: string;
  amount: number;
  status: 'draft' | 'sent' | 'paid' | 'overdue';
  quickbooks_id?: string;
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  company?: string;
  value?: number;
  status: 'new' | 'contacted' | 'qualified' | 'proposal' | 'won' | 'lost';
  pipedrive_id?: string;
}

// Agent context for vector search
export interface AgentContext {
  conversation_id: string;
  user_query: string;
  embedding?: number[];
  relevant_history?: any[];
}
