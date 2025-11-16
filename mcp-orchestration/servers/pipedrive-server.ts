#!/usr/bin/env node
/**
 * MCP Server for Pipedrive CRM Integration
 * Handles leads, deals, contacts, pipeline management
 */

import axios, { AxiosInstance } from 'axios';
import { MCPTool, MCPResponse, Lead } from '../shared/types.js';

class PipedriveMCPServer {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: `https://${process.env.PIPEDRIVE_COMPANY_DOMAIN}/api/v1`,
      params: {
        api_token: process.env.PIPEDRIVE_API_TOKEN,
      },
    });
  }

  getTools(): MCPTool[] {
    return [
      {
        name: 'pipedrive_get_deals',
        description: 'Get deals from Pipedrive pipeline',
        input_schema: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['open', 'won', 'lost', 'all'], default: 'all' },
            stage_id: { type: 'number', description: 'Filter by pipeline stage' },
            limit: { type: 'number', default: 50 },
          },
        },
      },
      {
        name: 'pipedrive_create_deal',
        description: 'Create a new deal in the pipeline',
        input_schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Deal title' },
            value: { type: 'number', description: 'Deal value' },
            person_id: { type: 'number', description: 'Contact person ID' },
            org_id: { type: 'number', description: 'Organization ID' },
            stage_id: { type: 'number', description: 'Pipeline stage' },
          },
          required: ['title'],
        },
      },
      {
        name: 'pipedrive_update_deal',
        description: 'Update an existing deal',
        input_schema: {
          type: 'object',
          properties: {
            deal_id: { type: 'number', description: 'Deal ID to update' },
            status: { type: 'string', enum: ['open', 'won', 'lost'] },
            stage_id: { type: 'number' },
            value: { type: 'number' },
          },
          required: ['deal_id'],
        },
      },
      {
        name: 'pipedrive_get_persons',
        description: 'Get contacts from Pipedrive',
        input_schema: {
          type: 'object',
          properties: {
            search_term: { type: 'string', description: 'Search by name or email' },
            limit: { type: 'number', default: 50 },
          },
        },
      },
      {
        name: 'pipedrive_create_person',
        description: 'Create a new contact',
        input_schema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            email: { type: 'array', items: { type: 'string' } },
            phone: { type: 'array', items: { type: 'string' } },
            org_id: { type: 'number' },
          },
          required: ['name'],
        },
      },
      {
        name: 'pipedrive_get_activities',
        description: 'Get activities (calls, meetings, tasks)',
        input_schema: {
          type: 'object',
          properties: {
            deal_id: { type: 'number' },
            person_id: { type: 'number' },
            type: { type: 'string', description: 'Activity type' },
            done: { type: 'boolean', description: 'Filter completed activities' },
          },
        },
      },
      {
        name: 'pipedrive_create_activity',
        description: 'Create a new activity (call, meeting, task)',
        input_schema: {
          type: 'object',
          properties: {
            subject: { type: 'string' },
            type: { type: 'string', description: 'call, meeting, task, etc.' },
            deal_id: { type: 'number' },
            person_id: { type: 'number' },
            due_date: { type: 'string', description: 'YYYY-MM-DD' },
            due_time: { type: 'string', description: 'HH:MM' },
          },
          required: ['subject', 'type'],
        },
      },
      {
        name: 'pipedrive_get_pipeline_stats',
        description: 'Get pipeline statistics and forecasting',
        input_schema: {
          type: 'object',
          properties: {
            pipeline_id: { type: 'number' },
          },
        },
      },
    ];
  }

  async executeTool(toolName: string, args: any): Promise<MCPResponse> {
    try {
      switch (toolName) {
        case 'pipedrive_get_deals':
          const dealsResponse = await this.api.get('/deals', {
            params: {
              status: args.status || 'all',
              stage_id: args.stage_id,
              limit: args.limit || 50,
            },
          });
          return {
            content: [
              {
                type: 'text',
                text: `Found ${dealsResponse.data.data?.length || 0} deals`,
                data: dealsResponse.data.data,
              },
            ],
          };

        case 'pipedrive_create_deal':
          const newDeal = await this.api.post('/deals', {
            title: args.title,
            value: args.value,
            person_id: args.person_id,
            org_id: args.org_id,
            stage_id: args.stage_id,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Created deal: ${args.title}`,
                data: newDeal.data.data,
              },
            ],
          };

        case 'pipedrive_update_deal':
          const updateData: any = {};
          if (args.status) updateData.status = args.status;
          if (args.stage_id) updateData.stage_id = args.stage_id;
          if (args.value) updateData.value = args.value;

          const updatedDeal = await this.api.put(`/deals/${args.deal_id}`, updateData);
          return {
            content: [
              {
                type: 'text',
                text: `Updated deal ${args.deal_id}`,
                data: updatedDeal.data.data,
              },
            ],
          };

        case 'pipedrive_get_persons':
          const personsResponse = await this.api.get('/persons', {
            params: {
              term: args.search_term,
              limit: args.limit || 50,
            },
          });
          return {
            content: [
              {
                type: 'text',
                text: `Found ${personsResponse.data.data?.length || 0} contacts`,
                data: personsResponse.data.data,
              },
            ],
          };

        case 'pipedrive_create_person':
          const newPerson = await this.api.post('/persons', {
            name: args.name,
            email: args.email,
            phone: args.phone,
            org_id: args.org_id,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Created contact: ${args.name}`,
                data: newPerson.data.data,
              },
            ],
          };

        case 'pipedrive_get_activities':
          const activitiesResponse = await this.api.get('/activities', {
            params: {
              deal_id: args.deal_id,
              person_id: args.person_id,
              type: args.type,
              done: args.done ? 1 : 0,
            },
          });
          return {
            content: [
              {
                type: 'text',
                text: `Found ${activitiesResponse.data.data?.length || 0} activities`,
                data: activitiesResponse.data.data,
              },
            ],
          };

        case 'pipedrive_create_activity':
          const newActivity = await this.api.post('/activities', {
            subject: args.subject,
            type: args.type,
            deal_id: args.deal_id,
            person_id: args.person_id,
            due_date: args.due_date,
            due_time: args.due_time,
          });
          return {
            content: [
              {
                type: 'text',
                text: `Created activity: ${args.subject}`,
                data: newActivity.data.data,
              },
            ],
          };

        case 'pipedrive_get_pipeline_stats':
          const statsResponse = await this.api.get('/pipelines', {
            params: {
              id: args.pipeline_id,
            },
          });
          return {
            content: [
              {
                type: 'text',
                text: 'Pipeline statistics',
                data: statsResponse.data.data,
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
            text: `Error: ${error.response?.data?.error || error.message}`,
          },
        ],
      };
    }
  }
}

async function main() {
  const server = new PipedriveMCPServer();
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

  console.error('Pipedrive MCP Server started');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { PipedriveMCPServer };
