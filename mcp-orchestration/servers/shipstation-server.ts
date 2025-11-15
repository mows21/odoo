#!/usr/bin/env node
/**
 * MCP Server for ShipStation Integration
 * Handles shipping, tracking, carriers, fulfillment
 */

import axios, { AxiosInstance } from 'axios';
import { MCPTool, MCPResponse, Shipment } from '../shared/types.js';

class ShipStationMCPServer {
  private api: AxiosInstance;

  constructor() {
    const auth = Buffer.from(
      `${process.env.SHIPSTATION_API_KEY}:${process.env.SHIPSTATION_API_SECRET}`
    ).toString('base64');

    this.api = axios.create({
      baseURL: 'https://ssapi.shipstation.com',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
    });
  }

  getTools(): MCPTool[] {
    return [
      {
        name: 'shipstation_get_orders',
        description: 'Get orders from ShipStation',
        input_schema: {
          type: 'object',
          properties: {
            order_status: {
              type: 'string',
              enum: ['awaiting_payment', 'awaiting_shipment', 'shipped', 'on_hold', 'cancelled'],
            },
            page: { type: 'number', default: 1 },
            page_size: { type: 'number', default: 50 },
          },
        },
      },
      {
        name: 'shipstation_create_label',
        description: 'Create shipping label for an order',
        input_schema: {
          type: 'object',
          properties: {
            order_id: { type: 'string', description: 'ShipStation order ID' },
            carrier_code: { type: 'string', description: 'e.g., fedex, ups, usps' },
            service_code: { type: 'string', description: 'e.g., fedex_ground, usps_priority_mail' },
            package_code: { type: 'string', description: 'Package type' },
            weight: {
              type: 'object',
              properties: {
                value: { type: 'number' },
                units: { type: 'string', enum: ['pounds', 'ounces', 'grams'] },
              },
            },
          },
          required: ['order_id', 'carrier_code', 'service_code'],
        },
      },
      {
        name: 'shipstation_get_shipments',
        description: 'Get shipments with tracking information',
        input_schema: {
          type: 'object',
          properties: {
            order_id: { type: 'string' },
            tracking_number: { type: 'string' },
            page: { type: 'number', default: 1 },
          },
        },
      },
      {
        name: 'shipstation_track_shipment',
        description: 'Get real-time tracking status',
        input_schema: {
          type: 'object',
          properties: {
            tracking_number: { type: 'string' },
            carrier_code: { type: 'string' },
          },
          required: ['tracking_number', 'carrier_code'],
        },
      },
      {
        name: 'shipstation_get_carriers',
        description: 'Get available shipping carriers and services',
        input_schema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'shipstation_void_label',
        description: 'Void/cancel a shipping label',
        input_schema: {
          type: 'object',
          properties: {
            shipment_id: { type: 'string', description: 'Shipment ID to void' },
          },
          required: ['shipment_id'],
        },
      },
      {
        name: 'shipstation_import_order',
        description: 'Import order from external source (Shopify)',
        input_schema: {
          type: 'object',
          properties: {
            order_number: { type: 'string' },
            order_date: { type: 'string' },
            customer_name: { type: 'string' },
            customer_email: { type: 'string' },
            ship_to: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                street1: { type: 'string' },
                city: { type: 'string' },
                state: { type: 'string' },
                postal_code: { type: 'string' },
                country: { type: 'string' },
              },
            },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sku: { type: 'string' },
                  name: { type: 'string' },
                  quantity: { type: 'number' },
                  unit_price: { type: 'number' },
                },
              },
            },
          },
          required: ['order_number', 'ship_to', 'items'],
        },
      },
    ];
  }

  async executeTool(toolName: string, args: any): Promise<MCPResponse> {
    try {
      switch (toolName) {
        case 'shipstation_get_orders':
          const ordersResponse = await this.api.get('/orders', {
            params: {
              orderStatus: args.order_status,
              page: args.page || 1,
              pageSize: args.page_size || 50,
            },
          });
          return {
            content: [
              {
                type: 'text',
                text: `Found ${ordersResponse.data.orders?.length || 0} orders`,
                data: ordersResponse.data.orders,
              },
            ],
          };

        case 'shipstation_create_label':
          const labelResponse = await this.api.post('/shipments/createlabel', {
            orderId: args.order_id,
            carrierCode: args.carrier_code,
            serviceCode: args.service_code,
            packageCode: args.package_code,
            weight: args.weight,
            testLabel: false,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Created label. Tracking: ${labelResponse.data.trackingNumber}`,
                data: labelResponse.data,
              },
            ],
          };

        case 'shipstation_get_shipments':
          const shipmentsResponse = await this.api.get('/shipments', {
            params: {
              orderId: args.order_id,
              trackingNumber: args.tracking_number,
              page: args.page || 1,
            },
          });
          return {
            content: [
              {
                type: 'text',
                text: `Found ${shipmentsResponse.data.shipments?.length || 0} shipments`,
                data: shipmentsResponse.data.shipments,
              },
            ],
          };

        case 'shipstation_track_shipment':
          const trackingResponse = await this.api.get(
            `/shipments/track?carrierCode=${args.carrier_code}&trackingNumber=${args.tracking_number}`
          );
          return {
            content: [
              {
                type: 'text',
                text: `Tracking status: ${trackingResponse.data.status}`,
                data: trackingResponse.data,
              },
            ],
          };

        case 'shipstation_get_carriers':
          const carriersResponse = await this.api.get('/carriers');
          return {
            content: [
              {
                type: 'text',
                text: `Available carriers`,
                data: carriersResponse.data,
              },
            ],
          };

        case 'shipstation_void_label':
          const voidResponse = await this.api.post('/shipments/voidlabel', {
            shipmentId: args.shipment_id,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Label voided successfully`,
                data: voidResponse.data,
              },
            ],
          };

        case 'shipstation_import_order':
          const importResponse = await this.api.post('/orders/createorder', {
            orderNumber: args.order_number,
            orderDate: args.order_date,
            orderStatus: 'awaiting_shipment',
            customerUsername: args.customer_email,
            customerEmail: args.customer_email,
            billTo: {
              name: args.customer_name,
            },
            shipTo: args.ship_to,
            items: args.items,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Order imported: ${args.order_number}`,
                data: importResponse.data,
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
  const server = new ShipStationMCPServer();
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

  console.error('ShipStation MCP Server started');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { ShipStationMCPServer };
