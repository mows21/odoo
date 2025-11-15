#!/usr/bin/env node
/**
 * MCP Server for Shopify Integration
 * Handles e-commerce orders, products, customers
 */

import Shopify from 'shopify-api-node';
import { MCPTool, MCPResponse, SalesOrder, Product, Customer } from '../shared/types.js';

class ShopifyMCPServer {
  private shopify: Shopify;

  constructor() {
    this.shopify = new Shopify({
      shopName: process.env.SHOPIFY_SHOP_NAME!,
      accessToken: process.env.SHOPIFY_ACCESS_TOKEN!,
    });
  }

  // Define available tools
  getTools(): MCPTool[] {
    return [
      {
        name: 'shopify_get_orders',
        description: 'Get orders from Shopify. Can filter by status, date range, customer.',
        input_schema: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              description: 'Order status filter',
              enum: ['any', 'open', 'closed', 'cancelled'],
            },
            limit: { type: 'number', description: 'Max orders to return', default: 50 },
            since_id: { type: 'string', description: 'Get orders after this ID' },
          },
        },
      },
      {
        name: 'shopify_get_order',
        description: 'Get a specific order by ID',
        input_schema: {
          type: 'object',
          properties: {
            order_id: { type: 'string', description: 'Shopify order ID' },
          },
          required: ['order_id'],
        },
      },
      {
        name: 'shopify_get_products',
        description: 'Get products from Shopify catalog',
        input_schema: {
          type: 'object',
          properties: {
            limit: { type: 'number', default: 50 },
            collection_id: { type: 'string', description: 'Filter by collection' },
          },
        },
      },
      {
        name: 'shopify_update_inventory',
        description: 'Update product inventory levels',
        input_schema: {
          type: 'object',
          properties: {
            variant_id: { type: 'string', description: 'Product variant ID' },
            quantity: { type: 'number', description: 'New inventory quantity' },
            location_id: { type: 'string', description: 'Inventory location' },
          },
          required: ['variant_id', 'quantity'],
        },
      },
      {
        name: 'shopify_get_customers',
        description: 'Get customer list from Shopify',
        input_schema: {
          type: 'object',
          properties: {
            limit: { type: 'number', default: 50 },
            since_id: { type: 'string' },
          },
        },
      },
      {
        name: 'shopify_create_fulfillment',
        description: 'Mark an order as fulfilled with tracking',
        input_schema: {
          type: 'object',
          properties: {
            order_id: { type: 'string' },
            tracking_number: { type: 'string' },
            tracking_company: { type: 'string' },
          },
          required: ['order_id'],
        },
      },
    ];
  }

  // Execute tool calls
  async executeTool(toolName: string, args: any): Promise<MCPResponse> {
    try {
      switch (toolName) {
        case 'shopify_get_orders':
          const orders = await this.shopify.order.list({
            status: args.status || 'any',
            limit: args.limit || 50,
            since_id: args.since_id,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Found ${orders.length} orders`,
                data: orders,
              },
            ],
          };

        case 'shopify_get_order':
          const order = await this.shopify.order.get(args.order_id);
          return {
            content: [
              {
                type: 'text',
                text: `Order #${order.order_number}`,
                data: order,
              },
            ],
          };

        case 'shopify_get_products':
          const products = await this.shopify.product.list({
            limit: args.limit || 50,
            collection_id: args.collection_id,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Found ${products.length} products`,
                data: products,
              },
            ],
          };

        case 'shopify_update_inventory':
          const inventoryLevel = await this.shopify.inventoryLevel.set({
            inventory_item_id: args.variant_id,
            location_id: args.location_id,
            available: args.quantity,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Updated inventory to ${args.quantity}`,
                data: inventoryLevel,
              },
            ],
          };

        case 'shopify_get_customers':
          const customers = await this.shopify.customer.list({
            limit: args.limit || 50,
            since_id: args.since_id,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Found ${customers.length} customers`,
                data: customers,
              },
            ],
          };

        case 'shopify_create_fulfillment':
          const fulfillment = await this.shopify.fulfillment.create(args.order_id, {
            tracking_number: args.tracking_number,
            tracking_company: args.tracking_company,
            notify_customer: true,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Created fulfillment for order ${args.order_id}`,
                data: fulfillment,
              },
            ],
          };

        default:
          throw new Error(`Unknown tool: ${toolName}`);
      }
    } catch (error: any) {
      return {
        content: [
          {
            type: 'text',
            text: `Error: ${error.message}`,
          },
        ],
      };
    }
  }
}

// MCP Server protocol implementation
async function main() {
  const server = new ShopifyMCPServer();
  const tools = server.getTools();

  // Simple stdio-based MCP server
  process.stdin.setEncoding('utf-8');
  process.stdin.on('data', async (data) => {
    try {
      const request = JSON.parse(data.toString());

      if (request.method === 'tools/list') {
        console.log(JSON.stringify({ tools }));
      } else if (request.method === 'tools/call') {
        const result = await server.executeTool(request.params.name, request.params.arguments);
        console.log(JSON.stringify(result));
      }
    } catch (error) {
      console.error('Server error:', error);
    }
  });

  console.error('Shopify MCP Server started');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { ShopifyMCPServer };
