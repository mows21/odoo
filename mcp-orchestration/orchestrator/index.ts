#!/usr/bin/env node
/**
 * Main Orchestrator Entry Point
 * Demonstrates AI agent orchestration across manufacturing ERP systems
 */

import 'dotenv/config';
import { agentCoordinator } from './agent-coordinator.js';

async function main() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║   Manufacturing ERP - AI Agent Orchestration System     ║');
  console.log('║   Shopify · Katana MRP · Pipedrive · ShipStation · QB   ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  const args = process.argv.slice(2);
  const command = args[0];

  try {
    switch (command) {
      case 'order':
        const orderId = args[1] || 'DEMO-001';
        await agentCoordinator.orchestrateOrderWorkflow(orderId);
        break;

      case 'manufacturing':
        await agentCoordinator.orchestrateManufacturingOptimization();
        break;

      case 'sales':
        const dealId = args[1] || '123';
        await agentCoordinator.orchestrateSalesPipeline(dealId);
        break;

      case 'reorder':
        await agentCoordinator.orchestrateSmartReordering();
        break;

      case 'demo':
        console.log('Running full demo of all workflows...\n');
        await runFullDemo();
        break;

      default:
        printUsage();
    }
  } catch (error) {
    console.error('\n❌ Error:', error);
    process.exit(1);
  }
}

async function runFullDemo() {
  console.log('═══════════════════════════════════════════════════════════\n');
  console.log('1️⃣  Order-to-Delivery Workflow\n');
  await agentCoordinator.orchestrateOrderWorkflow('DEMO-001');

  console.log('\n═══════════════════════════════════════════════════════════\n');
  console.log('2️⃣  Manufacturing Optimization\n');
  await agentCoordinator.orchestrateManufacturingOptimization();

  console.log('\n═══════════════════════════════════════════════════════════\n');
  console.log('3️⃣  Sales Pipeline Automation\n');
  await agentCoordinator.orchestrateSalesPipeline('123');

  console.log('\n═══════════════════════════════════════════════════════════\n');
  console.log('4️⃣  Smart Inventory Reordering\n');
  await agentCoordinator.orchestrateSmartReordering();

  console.log('\n✅ All demos completed!\n');
}

function printUsage() {
  console.log(`
Usage:
  npm run dev [command] [options]

Commands:
  order <order_id>     Execute order-to-delivery workflow
  manufacturing        Run manufacturing optimization
  sales <deal_id>      Orchestrate sales pipeline workflow
  reorder              Execute smart inventory reordering
  demo                 Run all workflows as demo

Examples:
  npm run dev order SHOP-12345
  npm run dev manufacturing
  npm run dev sales 789
  npm run dev reorder
  npm run dev demo
`);
}

main();
