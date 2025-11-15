/**
 * Activity Logger Agent
 *
 * Monitors all MCP servers and automatically logs activities to the feed
 * Works with: Shopify, Katana MRP, Pipedrive, ShipStation, QuickBooks
 */

import { createClient } from '@supabase/supabase-js';
import Anthropic from '@anthropic-ai/sdk';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

interface ActivityLog {
  department: string;
  category: string;
  action: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  actorType: 'user' | 'agent' | 'system';
  actorName: string;
  subjectType: string;
  subjectId: string;
  subjectName: string;
  title: string;
  description?: string;
  metadata?: any;
  platform: string;
  relatedOrderId?: string;
}

export class ActivityLoggerAgent {
  private sessionId: string;

  constructor() {
    this.sessionId = `activity-logger-${Date.now()}`;
  }

  /**
   * Log activity to database
   */
  async logActivity(activity: ActivityLog): Promise<string> {
    const { data: dept } = await supabase
      .from('departments')
      .select('id')
      .eq('code', activity.department)
      .single();

    if (!dept) {
      throw new Error(`Department ${activity.department} not found`);
    }

    // Use the SQL function that creates activity AND sends notifications
    const { data, error } = await supabase.rpc('create_activity_with_notifications', {
      p_department_id: dept.id,
      p_category: activity.category,
      p_action: activity.action,
      p_priority: activity.priority,
      p_actor_type: activity.actorType,
      p_actor_id: null, // Will be set by the agent
      p_actor_name: activity.actorName,
      p_subject_type: activity.subjectType,
      p_subject_id: activity.subjectId,
      p_subject_name: activity.subjectName,
      p_title: activity.title,
      p_description: activity.description || null,
      p_metadata: activity.metadata || {},
      p_platform: activity.platform,
      p_related_order_id: activity.relatedOrderId || null,
    });

    if (error) {
      console.error('Error logging activity:', error);
      throw error;
    }

    console.log(`✓ Activity logged: ${activity.title}`);
    return data;
  }

  /**
   * Monitor Shopify orders and log activities
   */
  async monitorShopify(orderData: any) {
    // Order created
    if (orderData.event === 'orders/create') {
      await this.logActivity({
        department: 'sales',
        category: 'order',
        action: 'created',
        priority: orderData.total_price > 1000 ? 'high' : 'normal',
        actorType: 'system',
        actorName: 'Shopify',
        subjectType: 'order',
        subjectId: orderData.id.toString(),
        subjectName: `Order #${orderData.order_number}`,
        title: `New order #${orderData.order_number} ($${orderData.total_price})`,
        description: `Customer: ${orderData.customer?.email || 'Guest'}, Items: ${orderData.line_items.length}`,
        metadata: {
          customer_email: orderData.customer?.email,
          line_items_count: orderData.line_items.length,
          total_price: orderData.total_price,
          currency: orderData.currency,
        },
        platform: 'shopify',
        relatedOrderId: orderData.id.toString(),
      });
    }

    // Order fulfilled
    if (orderData.event === 'orders/fulfilled') {
      await this.logActivity({
        department: 'shipping',
        category: 'order',
        action: 'completed',
        priority: 'normal',
        actorType: 'system',
        actorName: 'Shopify',
        subjectType: 'order',
        subjectId: orderData.id.toString(),
        subjectName: `Order #${orderData.order_number}`,
        title: `Order #${orderData.order_number} fulfilled`,
        description: `All items have been fulfilled and ready to ship`,
        platform: 'shopify',
        relatedOrderId: orderData.id.toString(),
      });
    }
  }

  /**
   * Monitor Katana MRP manufacturing orders
   */
  async monitorKatanaMRP(moData: any) {
    // Manufacturing order created
    if (moData.status === 'planned') {
      await this.logActivity({
        department: 'manufacturing',
        category: 'manufacturing',
        action: 'created',
        priority: moData.due_date && new Date(moData.due_date) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) ? 'high' : 'normal',
        actorType: 'system',
        actorName: 'Katana MRP',
        subjectType: 'manufacturing_order',
        subjectId: moData.id,
        subjectName: `MO-${moData.id}`,
        title: `Manufacturing order created for ${moData.product_variant?.name}`,
        description: `Quantity: ${moData.quantity}, Due: ${moData.due_date}`,
        metadata: {
          product_id: moData.product_variant_id,
          quantity: moData.quantity,
          due_date: moData.due_date,
        },
        platform: 'katana',
        relatedOrderId: moData.sales_order_id,
      });
    }

    // Manufacturing order in progress
    if (moData.status === 'in_progress') {
      await this.logActivity({
        department: 'manufacturing',
        category: 'manufacturing',
        action: 'updated',
        priority: 'normal',
        actorType: 'agent',
        actorName: 'Production Agent',
        subjectType: 'manufacturing_order',
        subjectId: moData.id,
        subjectName: `MO-${moData.id}`,
        title: `Production started for ${moData.product_variant?.name}`,
        description: `Manufacturing order is now in progress`,
        platform: 'katana',
        relatedOrderId: moData.sales_order_id,
      });
    }

    // Manufacturing order completed
    if (moData.status === 'done') {
      await this.logActivity({
        department: 'manufacturing',
        category: 'manufacturing',
        action: 'completed',
        priority: 'normal',
        actorType: 'system',
        actorName: 'Katana MRP',
        subjectType: 'manufacturing_order',
        subjectId: moData.id,
        subjectName: `MO-${moData.id}`,
        title: `Production completed for ${moData.product_variant?.name}`,
        description: `${moData.quantity} units manufactured successfully`,
        metadata: {
          quantity_produced: moData.quantity,
          completed_at: new Date().toISOString(),
        },
        platform: 'katana',
        relatedOrderId: moData.sales_order_id,
      });

      // Update inventory activity
      await this.logActivity({
        department: 'inventory',
        category: 'inventory',
        action: 'updated',
        priority: 'normal',
        actorType: 'system',
        actorName: 'Katana MRP',
        subjectType: 'product',
        subjectId: moData.product_variant_id,
        subjectName: moData.product_variant?.name,
        title: `Inventory updated: +${moData.quantity} ${moData.product_variant?.name}`,
        description: `Stock increased from production completion`,
        platform: 'katana',
      });
    }
  }

  /**
   * Monitor ShipStation shipments
   */
  async monitorShipStation(shipmentData: any) {
    // Shipment created (label generated)
    if (shipmentData.event === 'shipment_created') {
      await this.logActivity({
        department: 'shipping',
        category: 'shipment',
        action: 'created',
        priority: 'normal',
        actorType: 'agent',
        actorName: 'Shipping Agent',
        subjectType: 'shipment',
        subjectId: shipmentData.shipment_id.toString(),
        subjectName: `Shipment ${shipmentData.tracking_number}`,
        title: `Shipping label created for order #${shipmentData.order_number}`,
        description: `Carrier: ${shipmentData.carrier}, Tracking: ${shipmentData.tracking_number}`,
        metadata: {
          carrier: shipmentData.carrier,
          tracking_number: shipmentData.tracking_number,
          service_code: shipmentData.service_code,
          weight: shipmentData.weight,
        },
        platform: 'shipstation',
        relatedOrderId: shipmentData.order_id.toString(),
      });

      // Store in shipments table
      await supabase.from('shipments').insert({
        tracking_number: shipmentData.tracking_number,
        carrier: shipmentData.carrier,
        order_id: shipmentData.order_id.toString(),
        shipstation_id: shipmentData.shipment_id.toString(),
        status: 'pending',
        ship_to: shipmentData.ship_to,
        weight_oz: shipmentData.weight.value,
      });
    }

    // Shipment shipped
    if (shipmentData.event === 'shipment_shipped') {
      await this.logActivity({
        department: 'shipping',
        category: 'shipment',
        action: 'shipped',
        priority: 'high',
        actorType: 'system',
        actorName: 'ShipStation',
        subjectType: 'shipment',
        subjectId: shipmentData.shipment_id.toString(),
        subjectName: `Shipment ${shipmentData.tracking_number}`,
        title: `📦 Order #${shipmentData.order_number} shipped!`,
        description: `Carrier: ${shipmentData.carrier}, Est. Delivery: ${shipmentData.estimated_delivery_date}`,
        metadata: {
          tracking_url: shipmentData.tracking_url,
          estimated_delivery_date: shipmentData.estimated_delivery_date,
        },
        platform: 'shipstation',
        relatedOrderId: shipmentData.order_id.toString(),
      });

      // Update shipments table
      await supabase
        .from('shipments')
        .update({
          status: 'in_transit',
          shipped_at: new Date().toISOString(),
          estimated_delivery_date: shipmentData.estimated_delivery_date,
        })
        .eq('tracking_number', shipmentData.tracking_number);

      // IMPORTANT: Notify receiver automatically
      await this.notifyReceiver(shipmentData);
    }

    // Shipment delivered
    if (shipmentData.event === 'shipment_delivered') {
      await this.logActivity({
        department: 'shipping',
        category: 'shipment',
        action: 'delivered',
        priority: 'normal',
        actorType: 'system',
        actorName: 'ShipStation',
        subjectType: 'shipment',
        subjectId: shipmentData.shipment_id.toString(),
        subjectName: `Shipment ${shipmentData.tracking_number}`,
        title: `✅ Order #${shipmentData.order_number} delivered`,
        description: `Delivered successfully`,
        platform: 'shipstation',
        relatedOrderId: shipmentData.order_id.toString(),
      });

      // Update shipments table
      await supabase
        .from('shipments')
        .update({
          status: 'delivered',
          actual_delivery_date: new Date().toISOString(),
        })
        .eq('tracking_number', shipmentData.tracking_number);
    }
  }

  /**
   * Monitor Katana Purchase Orders (Raw Materials)
   */
  async monitorPurchaseOrders(poData: any) {
    // PO created
    if (poData.event === 'purchase_order_created') {
      await this.logActivity({
        department: 'purchasing',
        category: 'purchase',
        action: 'created',
        priority: 'normal',
        actorType: 'agent',
        actorName: 'Purchasing Agent',
        subjectType: 'purchase_order',
        subjectId: poData.id,
        subjectName: `PO-${poData.po_number}`,
        title: `Purchase order ${poData.po_number} created`,
        description: `Supplier: ${poData.supplier_name}, Total: $${poData.total}`,
        metadata: {
          supplier: poData.supplier_name,
          total_amount: poData.total,
          line_items: poData.line_items,
        },
        platform: 'katana',
      });

      // Store in purchase_orders table
      await supabase.from('purchase_orders').insert({
        po_number: poData.po_number,
        katana_po_id: poData.id,
        supplier_name: poData.supplier_name,
        status: 'draft',
        line_items: poData.line_items,
        total_amount: poData.total,
        expected_delivery_date: poData.expected_delivery_date,
      });
    }

    // PO in transit (material is coming)
    if (poData.status === 'in_transit') {
      await this.logActivity({
        department: 'purchasing',
        category: 'purchase',
        action: 'in_transit',
        priority: 'high',
        actorType: 'system',
        actorName: 'Supplier',
        subjectType: 'purchase_order',
        subjectId: poData.id,
        subjectName: `PO-${poData.po_number}`,
        title: `🚚 Raw materials incoming: PO-${poData.po_number}`,
        description: `Expected delivery: ${poData.expected_delivery_date}`,
        metadata: {
          tracking_number: poData.tracking_number,
          expected_delivery_date: poData.expected_delivery_date,
        },
        platform: 'katana',
      });

      // Update purchase_orders table
      await supabase
        .from('purchase_orders')
        .update({ status: 'in_transit' })
        .eq('po_number', poData.po_number);

      // IMPORTANT: Notify receiver about incoming delivery
      await this.notifyReceiverPO(poData);
    }

    // PO received
    if (poData.status === 'received') {
      await this.logActivity({
        department: 'purchasing',
        category: 'purchase',
        action: 'received',
        priority: 'normal',
        actorType: 'user',
        actorName: poData.received_by || 'Warehouse Staff',
        subjectType: 'purchase_order',
        subjectId: poData.id,
        subjectName: `PO-${poData.po_number}`,
        title: `✅ Raw materials received: PO-${poData.po_number}`,
        description: `All items received and checked in`,
        platform: 'katana',
      });

      // Update purchase_orders table
      await supabase
        .from('purchase_orders')
        .update({
          status: 'received',
          actual_delivery_date: new Date().toISOString(),
        })
        .eq('po_number', poData.po_number);
    }
  }

  /**
   * Notify receiver about incoming shipment
   */
  private async notifyReceiver(shipmentData: any) {
    const { data: shippingUsers } = await supabase
      .from('users')
      .select('*')
      .eq('department_id', (await supabase.from('departments').select('id').eq('code', 'shipping').single()).data?.id);

    if (shippingUsers) {
      for (const user of shippingUsers) {
        await supabase.from('notifications').insert({
          user_id: user.id,
          title: `📦 Incoming Delivery: Order #${shipmentData.order_number}`,
          message: `Tracking: ${shipmentData.tracking_number}, Est. Delivery: ${shipmentData.estimated_delivery_date}`,
          channel: 'email',
          action_url: `/shipments/${shipmentData.tracking_number}`,
        });
      }
    }
  }

  /**
   * Notify receiver about incoming purchase order
   */
  private async notifyReceiverPO(poData: any) {
    const { data: purchasingUsers } = await supabase
      .from('users')
      .select('*')
      .eq('department_id', (await supabase.from('departments').select('id').eq('code', 'purchasing').single()).data?.id);

    if (purchasingUsers) {
      for (const user of purchasingUsers) {
        await supabase.from('notifications').insert({
          user_id: user.id,
          title: `🚚 Raw Materials Arriving: PO-${poData.po_number}`,
          message: `Supplier: ${poData.supplier_name}, Expected: ${poData.expected_delivery_date}`,
          channel: 'sms', // High priority for receiving
          action_url: `/purchase-orders/${poData.id}`,
        });
      }
    }
  }

  /**
   * Monitor Pipedrive deals
   */
  async monitorPipedrive(dealData: any) {
    if (dealData.event === 'deal.won') {
      await this.logActivity({
        department: 'sales',
        category: 'deal',
        action: 'won',
        priority: dealData.value > 5000 ? 'high' : 'normal',
        actorType: 'user',
        actorName: dealData.owner_name,
        subjectType: 'deal',
        subjectId: dealData.id.toString(),
        subjectName: dealData.title,
        title: `🎉 Deal won: ${dealData.title} ($${dealData.value})`,
        description: `Sales rep: ${dealData.owner_name}`,
        metadata: {
          value: dealData.value,
          person_name: dealData.person_name,
        },
        platform: 'pipedrive',
      });
    }
  }

  /**
   * Log agent session for analytics
   */
  async logAgentSession(sessionData: {
    agentName: string;
    agentType: string;
    taskDescription: string;
    tokensUsed: number;
    costUsd: number;
    durationMs: number;
    toolsUsed: string[];
    status: 'completed' | 'failed';
    errorMessage?: string;
  }) {
    await supabase.from('agent_sessions').insert({
      agent_name: sessionData.agentName,
      agent_type: sessionData.agentType,
      session_id: this.sessionId,
      task_description: sessionData.taskDescription,
      tokens_used: sessionData.tokensUsed,
      cost_usd: sessionData.costUsd,
      duration_ms: sessionData.durationMs,
      tools_used: sessionData.toolsUsed,
      status: sessionData.status,
      error_message: sessionData.errorMessage,
      completed_at: new Date().toISOString(),
    });

    console.log(`✓ Agent session logged: ${sessionData.agentName} (${sessionData.tokensUsed} tokens, $${sessionData.costUsd})`);
  }
}

// Export singleton instance
export const activityLogger = new ActivityLoggerAgent();
