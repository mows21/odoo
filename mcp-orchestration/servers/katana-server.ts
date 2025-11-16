#!/usr/bin/env node
/**
 * MCP Server for Katana MRP Integration
 * Handles manufacturing orders, inventory, BOMs, purchase orders
 */

import axios, { AxiosInstance } from 'axios';
import { MCPTool, MCPResponse, ManufacturingOrder } from '../shared/types.js';

class KatanaMCPServer {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: process.env.KATANA_API_URL || 'https://api.katanamrp.com/v1',
      headers: {
        'X-API-KEY': process.env.KATANA_API_KEY!,
        'Content-Type': 'application/json',
      },
    });
  }

  getTools(): MCPTool[] {
    return [
      {
        name: 'katana_get_manufacturing_orders',
        description: 'Get manufacturing orders from Katana MRP',
        input_schema: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              description: 'Filter by status',
              enum: ['planned', 'in_progress', 'done', 'cancelled'],
            },
            limit: { type: 'number', default: 50 },
          },
        },
      },
      {
        name: 'katana_create_manufacturing_order',
        description: 'Create a new manufacturing order',
        input_schema: {
          type: 'object',
          properties: {
            product_variant_id: { type: 'string', description: 'Product to manufacture' },
            quantity: { type: 'number', description: 'Quantity to produce' },
            sales_order_id: { type: 'string', description: 'Linked sales order' },
            due_date: { type: 'string', description: 'Expected completion date' },
          },
          required: ['product_variant_id', 'quantity'],
        },
      },
      {
        name: 'katana_get_inventory',
        description: 'Get current inventory levels',
        input_schema: {
          type: 'object',
          properties: {
            location_id: { type: 'string' },
            low_stock_only: { type: 'boolean', default: false },
          },
        },
      },
      {
        name: 'katana_get_bom',
        description: 'Get Bill of Materials for a product',
        input_schema: {
          type: 'object',
          properties: {
            product_id: { type: 'string', description: 'Product ID' },
          },
          required: ['product_id'],
        },
      },
      {
        name: 'katana_update_inventory',
        description: 'Update inventory levels (stock adjustments)',
        input_schema: {
          type: 'object',
          properties: {
            variant_id: { type: 'string' },
            quantity_change: { type: 'number', description: 'Positive or negative adjustment' },
            reason: { type: 'string', description: 'Reason for adjustment' },
          },
          required: ['variant_id', 'quantity_change'],
        },
      },
      {
        name: 'katana_get_purchase_orders',
        description: 'Get purchase orders for materials',
        input_schema: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['draft', 'sent', 'received'] },
            limit: { type: 'number', default: 50 },
          },
        },
      },
      {
        name: 'katana_create_purchase_order',
        description: 'Create purchase order for raw materials',
        input_schema: {
          type: 'object',
          properties: {
            supplier_id: { type: 'string' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  variant_id: { type: 'string' },
                  quantity: { type: 'number' },
                },
              },
            },
            expected_delivery_date: { type: 'string' },
          },
          required: ['supplier_id', 'items'],
        },
      },
    ];
  }

  async executeTool(toolName: string, args: any): Promise<MCPResponse> {
    try {
      switch (toolName) {
        case 'katana_get_manufacturing_orders':
          const moResponse = await this.api.get('/manufacturing_orders', {
            params: {
              status: args.status,
              limit: args.limit || 50,
            },
          });
          return {
            content: [
              {
                type: 'text',
                text: `Found ${moResponse.data.length} manufacturing orders`,
                data: moResponse.data,
              },
            ],
          };

        case 'katana_create_manufacturing_order':
          const newMO = await this.api.post('/manufacturing_orders', {
            product_variant_id: args.product_variant_id,
            quantity: args.quantity,
            sales_order_id: args.sales_order_id,
            due_date: args.due_date,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Created manufacturing order ${newMO.data.id}`,
                data: newMO.data,
              },
            ],
          };

        case 'katana_get_inventory':
          const inventory = await this.api.get('/stock_items', {
            params: {
              location_id: args.location_id,
              low_stock_only: args.low_stock_only,
            },
          });
          return {
            content: [
              {
                type: 'text',
                text: `Inventory levels retrieved`,
                data: inventory.data,
              },
            ],
          };

        case 'katana_get_bom':
          const bom = await this.api.get(`/recipes/${args.product_id}`);
          return {
            content: [
              {
                type: 'text',
                text: `BOM for product ${args.product_id}`,
                data: bom.data,
              },
            ],
          };

        case 'katana_update_inventory':
          const adjustment = await this.api.post('/stock_adjustments', {
            variant_id: args.variant_id,
            quantity_change: args.quantity_change,
            reason: args.reason,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Inventory adjusted by ${args.quantity_change}`,
                data: adjustment.data,
              },
            ],
          };

        case 'katana_get_purchase_orders':
          const pos = await this.api.get('/purchase_orders', {
            params: {
              status: args.status,
              limit: args.limit || 50,
            },
          });
          return {
            content: [
              {
                type: 'text',
                text: `Found ${pos.data.length} purchase orders`,
                data: pos.data,
              },
            ],
          };

        case 'katana_create_purchase_order':
          const newPO = await this.api.post('/purchase_orders', {
            supplier_id: args.supplier_id,
            items: args.items,
            expected_delivery_date: args.expected_delivery_date,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Created purchase order ${newPO.data.id}`,
                data: newPO.data,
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
            text: `Error: ${error.response?.data?.message || error.message}`,
          },
        ],
      };
    }
  }
}

async function main() {
  const server = new KatanaMCPServer();
  const tools = server.getTools();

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

  console.error('Katana MRP Server started');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { KatanaMCPServer };
